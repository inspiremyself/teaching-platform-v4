<template>
  <div class="text-answer-editor" @paste="handlePaste">
    <el-input
      :model-value="currentText"
      type="textarea"
      :rows="rows"
      :maxlength="maxlength"
      show-word-limit
      :disabled="disabled"
      :placeholder="placeholder"
      @update:model-value="updateText"
    />

    <div v-if="supportsImages" class="text-answer-editor__images">
      <div class="text-answer-editor__images-header">
        <span>答题截图（最多 5 张）</span>
        <span v-if="compressionHint" class="text-answer-editor__compression-hint">{{ compressionHint }}</span>
      </div>

      <div v-if="currentImages.length" class="text-answer-editor__thumb-list">
        <div
          v-for="(image, index) in currentImages"
          :key="image.path"
          class="text-answer-editor__thumb"
        >
          <img
            :src="previewUrlOf(image.path)"
            :alt="image.name"
            class="text-answer-editor__thumb-image"
            @click="handleThumbClick(image.path)"
          />
          <el-button
            v-if="!disabled"
            class="app-custom-button text-answer-editor__remove"
            @click.stop="removeImage(index)"
           link type="danger">
            删除
          </el-button>
          <span v-if="image.compressed" class="text-answer-editor__badge">已压缩</span>
        </div>
      </div>

      <div v-if="!disabled && currentImages.length < 5" class="text-answer-editor__upload-row">
        <input
          ref="fileInputRef"
          class="text-answer-editor__file-input"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          @change="handleFileChange"
        />
        <el-button :loading="uploading" @click="openFilePicker">添加图片</el-button>
        <p class="text-answer-editor__upload-tip">
          支持 <strong>png / jpeg / webp</strong>，单张不超过 <strong>1MB</strong>；
          在本页按 <kbd>Ctrl</kbd>+<kbd>V</kbd> 或 <kbd>⌘</kbd>+<kbd>V</kbd> 可<strong>粘贴截图</strong>
        </p>
      </div>
    </div>
  </div>

  <el-image-viewer
    v-if="supportsImages && viewerVisible && viewerUrlList.length"
    teleported
    :url-list="viewerUrlList"
    :initial-index="viewerInitialIndex"
    @close="closePreview"
  />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { uploadStudentLabAnswerImage } from '@/api/labs';
import { useLabAnswerImageViewer } from '@/components/lab/useLabAnswerImageViewer';
import { fetchLabAnswerImageBlobUrl, revokeLabAnswerImageBlobUrl } from '@/utils/labAnswerImage';
import { compressLabAnswerImage, toLabAnswerImageMeta } from './compressLabAnswerImage';
import type { LabAnswerDraft, LabAnswerImageDraftMeta } from './types';

const props = withDefaults(defineProps<{
  modelValue: LabAnswerDraft | null;
  labId?: number | string;
  stepId?: number | string;
  enableImages?: boolean;
  disabled?: boolean;
  placeholder?: string;
  rows?: number;
  maxlength?: number;
}>(), {
  enableImages: false,
  disabled: false,
  placeholder: '',
  rows: 8,
  maxlength: 5000,
});

const emit = defineEmits<{
  'update:modelValue': [value: LabAnswerDraft];
  'images-removed': [];
}>();

const fileInputRef = ref<HTMLInputElement | null>(null);
const uploading = ref(false);
const compressionHint = ref('');
const localPreviewUrls = reactive<Record<string, string>>({});
const remotePreviewUrls = reactive<Record<string, string>>({});
let remotePreviewLoadGeneration = 0;
const {
  viewerVisible,
  viewerUrlList,
  viewerInitialIndex,
  openPreview,
  closePreview,
} = useLabAnswerImageViewer();

const currentText = computed(() => (props.modelValue?.kind === 'text' ? props.modelValue.text : ''));
const currentImages = computed(() => (props.modelValue?.kind === 'text' ? props.modelValue.images : []));
const supportsImages = computed(() => props.enableImages && props.modelValue?.kind === 'text');
const previewUrlMap = computed(() => ({
  ...remotePreviewUrls,
  ...localPreviewUrls,
}));

const previewUrlOf = (path: string) => localPreviewUrls[path] || remotePreviewUrls[path] || '';

const revokePreviewUrl = (url?: string) => {
  revokeLabAnswerImageBlobUrl(url);
};

const cacheRemotePreviewUrl = (path: string, fetchedUrl: string) => {
  if (localPreviewUrls[path] || remotePreviewUrls[path]) {
    revokePreviewUrl(fetchedUrl);
    return Boolean(previewUrlOf(path));
  }
  remotePreviewUrls[path] = fetchedUrl;
  return true;
};

const imagePreviewScopeKey = computed(() => {
  const stepKey = props.stepId == null ? '' : String(props.stepId);
  const pathKey = currentImages.value.map((image) => image.path).join('\0');
  return `${stepKey}\0${pathKey}`;
});

const ensurePreviewUrl = async (path: string, scopeAtClick: string) => {
  if (previewUrlOf(path)) {
    return true;
  }

  try {
    const fetchedUrl = await fetchLabAnswerImageBlobUrl(path);
    if (imagePreviewScopeKey.value !== scopeAtClick) {
      revokePreviewUrl(fetchedUrl);
      return false;
    }
    return cacheRemotePreviewUrl(path, fetchedUrl);
  } catch {
    if (imagePreviewScopeKey.value === scopeAtClick && !previewUrlOf(path)) {
      remotePreviewUrls[path] = '';
    }
    return false;
  }
};

const handleThumbClick = async (path: string) => {
  if (!supportsImages.value) {
    return;
  }

  const scopeAtClick = imagePreviewScopeKey.value;
  const orderedPathsAtClick = currentImages.value.map((item) => item.path);
  if (!(await ensurePreviewUrl(path, scopeAtClick))) {
    return;
  }
  if (imagePreviewScopeKey.value !== scopeAtClick) {
    return;
  }

  void openPreview(
    path,
    orderedPathsAtClick,
    previewUrlMap,
    () => imagePreviewScopeKey.value !== scopeAtClick,
  );
};

const emitDraft = (text: string, images: LabAnswerImageDraftMeta[]) => {
  emit('update:modelValue', {
    kind: 'text',
    text,
    images,
  });
};

const updateText = (value: string | number) => {
  emitDraft(String(value ?? ''), currentImages.value);
};

const clearRemotePreviewUrls = () => {
  Object.values(remotePreviewUrls).forEach(revokePreviewUrl);
  Object.keys(remotePreviewUrls).forEach((key) => {
    delete remotePreviewUrls[key];
  });
};

const clearLocalPreviewUrls = (pathsToKeep: Set<string> = new Set()) => {
  Object.entries(localPreviewUrls).forEach(([path, url]) => {
    if (!pathsToKeep.has(path)) {
      revokePreviewUrl(url);
      delete localPreviewUrls[path];
    }
  });
};

const loadRemotePreviewUrls = async (
  images: LabAnswerImageDraftMeta[],
  generation: number,
) => {
  const activePaths = new Set(images.map((image) => image.path).filter(Boolean));

  for (const path of Object.keys(remotePreviewUrls)) {
    if (!activePaths.has(path)) {
      revokePreviewUrl(remotePreviewUrls[path]);
      delete remotePreviewUrls[path];
    }
  }

  for (const image of images) {
    if (!image.path || localPreviewUrls[image.path] || remotePreviewUrls[image.path]) {
      continue;
    }
    try {
      const fetchedUrl = await fetchLabAnswerImageBlobUrl(image.path);
      if (generation !== remotePreviewLoadGeneration) {
        revokePreviewUrl(fetchedUrl);
        return;
      }
      if (!cacheRemotePreviewUrl(image.path, fetchedUrl)) {
        continue;
      }
    } catch {
      if (generation !== remotePreviewLoadGeneration) {
        return;
      }
      if (!previewUrlOf(image.path)) {
        remotePreviewUrls[image.path] = '';
      }
    }
  }
};

watch(imagePreviewScopeKey, (_scopeKey, previousScopeKey) => {
  if (previousScopeKey !== undefined) {
    closePreview();
  }
  const activePaths = new Set(currentImages.value.map((image) => image.path).filter(Boolean));
  clearLocalPreviewUrls(activePaths);
  const generation = ++remotePreviewLoadGeneration;
  void loadRemotePreviewUrls(currentImages.value, generation);
}, { immediate: true });

watch(supportsImages, (enabled) => {
  if (!enabled) {
    closePreview();
  }
});

const ALLOWED_PASTE_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const pasteImageExtension = (mime: string) => {
  if (mime === 'image/png') {
    return 'png';
  }
  if (mime === 'image/webp') {
    return 'webp';
  }
  return 'jpg';
};

const normalizePastedFileName = (file: File, mime: string): File => {
  const trimmedName = file.name.trim();
  const name = trimmedName && trimmedName.includes('.')
    ? trimmedName
    : `paste-${Date.now()}.${pasteImageExtension(mime)}`;
  return new File([file], name, { type: mime, lastModified: file.lastModified });
};

const processImageFile = async (file: File) => {
  if (!props.labId || !props.stepId) {
    ElMessage.error('缺少实验题项信息，无法上传图片');
    return;
  }
  if (currentImages.value.length >= 5) {
    ElMessage.warning('单题最多上传 5 张图片');
    return;
  }

  uploading.value = true;
  compressionHint.value = '';
  try {
    const compressed = await compressLabAnswerImage(file);
    const uploaded = await uploadStudentLabAnswerImage(props.labId, props.stepId, compressed.file);
    const imageMeta = toLabAnswerImageMeta(uploaded, {
      compressed: compressed.compressed,
      originalSize: compressed.originalSize,
    });
    localPreviewUrls[imageMeta.path] = URL.createObjectURL(compressed.file);
    emitDraft(currentText.value, [...currentImages.value, imageMeta]);
    if (compressed.compressed) {
      compressionHint.value = '已自动压缩部分图片以符合 1MB 限制';
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '图片上传失败');
  } finally {
    uploading.value = false;
  }
};

const handlePaste = async (event: ClipboardEvent) => {
  if (!supportsImages.value || props.disabled) {
    return;
  }

  const items = event.clipboardData?.items;
  if (!items?.length) {
    return;
  }

  let sawAnyImageItem = false;
  const imageFiles: File[] = [];

  for (const item of items) {
    if (!item.type.startsWith('image/')) {
      continue;
    }
    sawAnyImageItem = true;
    const file = item.getAsFile();
    if (!file) {
      continue;
    }
    const mime = (file.type || item.type).trim().toLowerCase();
    if (!ALLOWED_PASTE_IMAGE_MIMES.has(mime)) {
      continue;
    }
    imageFiles.push(normalizePastedFileName(file, mime));
  }

  if (!sawAnyImageItem) {
    return;
  }

  event.preventDefault();

  if (imageFiles.length === 0) {
    ElMessage.error('仅支持 png、jpeg、webp 图片');
    return;
  }

  if (uploading.value) {
    ElMessage.warning('正在上传图片，请稍候');
    return;
  }

  for (const file of imageFiles) {
    if (currentImages.value.length >= 5) {
      ElMessage.warning('单题最多上传 5 张图片');
      break;
    }
    await processImageFile(file);
  }
};

const openFilePicker = () => {
  fileInputRef.value?.click();
};

const removeImage = (index: number) => {
  closePreview();
  const removed = currentImages.value[index];
  const nextImages = currentImages.value.filter((_, imageIndex) => imageIndex !== index);
  if (removed?.path) {
    revokePreviewUrl(localPreviewUrls[removed.path]);
    revokePreviewUrl(remotePreviewUrls[removed.path]);
    delete localPreviewUrls[removed.path];
    delete remotePreviewUrls[removed.path];
  }
  emitDraft(currentText.value, nextImages);
  emit('images-removed');
};

const handleFileChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';

  if (!file) {
    return;
  }

  await processImageFile(file);
};

onBeforeUnmount(() => {
  closePreview();
  clearLocalPreviewUrls();
  clearRemotePreviewUrls();
});
</script>

<style scoped>
.text-answer-editor__images {
  margin-top: var(--space-4xl);
}

.text-answer-editor__images-header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-2xl);
  color: var(--color-slate-600);
  font-size: var(--font-size-base);
  font-weight: 600;
}

.text-answer-editor__compression-hint {
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 500;
}

.text-answer-editor__thumb-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
}

.text-answer-editor__thumb {
  position: relative;
  width: var(--size-112);
}

.text-answer-editor__thumb-image {
  width: var(--size-112);
  height: var(--size-112);
  object-fit: cover;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  cursor: zoom-in;
}

.text-answer-editor__remove {
  position: absolute;
  top: 6px;
  right: 6px;
  border: none;
  border-radius: var(--radius-pill);
  padding: var(--space-2xs) var(--space-2);
  background: rgba(15, 23, 42, 0.72);
  color: var(--color-text-inverse);
  font-size: var(--font-size-sm);
  cursor: pointer;
}

.text-answer-editor__badge {
  display: inline-block;
  margin-top: var(--space-md);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
}

.text-answer-editor__upload-row {
  display: flex;
  align-items: center;
  gap: var(--space-2xl);
  flex-wrap: wrap;
}

.text-answer-editor__file-input {
  display: none;
}

.text-answer-editor__upload-tip {
  flex: 1 1 100%;
  margin: var(--space-1) 0 0;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  border: 1px solid var(--color-teal-200);
  background: var(--color-brand-teacher-soft);
  color: var(--color-teal-800);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.text-answer-editor__upload-tip strong {
  font-weight: 600;
  color: var(--color-brand-teacher);
}

.text-answer-editor__upload-tip kbd {
  display: inline-block;
  margin: 0 var(--space-hairline);
  padding: var(--space-hairline) var(--space-md);
  border: 1px solid var(--color-teal-300);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-teal-900);
  font-family: inherit;
  font-size: var(--font-size-sm);
  font-weight: 600;
  line-height: var(--line-height-heading);
  box-shadow: 0 1px 0 var(--color-teal-100);
}
</style>
