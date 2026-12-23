<template>
  <div class="page materials-page workbench-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header materials-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>教学资料</h1>
            <p>集中管理上传、可见范围、下载和资料信息维护。</p>
          </div>
          <div class="workbench-header__actions">
            <el-button type="primary" @click="openUploadDialog">上传资料</el-button>
          </div>
        </div>

        <div class="workbench-meta materials-meta">
          <span class="workbench-meta__item"><strong>{{ p.total.value }}</strong> 总资料</span>
          <span class="workbench-meta__item"><strong>{{ publicCount }}</strong> 全体可见</span>
          <span class="workbench-meta__item"><strong>{{ teacherOnlyCount }}</strong> 教师内部</span>
          <span class="workbench-meta__item">{{ activeVisibilityLabel }}</span>
          <span class="workbench-meta__item">{{ activeCategoryLabel }}</span>
        </div>
      </section>

      <AppToolbarCard class="materials-toolbar-card">
        <div class="materials-toolbar-card__main">
          <div class="toolbar-search app-search-field">
            <span class="material-symbols-outlined">search</span>
            <el-input :model-value="filterText('keyword')" placeholder="搜索标题、文件名、类别或说明" clearable @input="onKeywordInput" />
          </div>
          <div class="toolbar-filters">
            <el-select class="app-filter-field" :model-value="filterText('visibility')" placeholder="全部可见范围" clearable @change="onVisibilityChange">
              <el-option label="全部可见范围" value="" />
              <el-option label="全体可见" value="ALL" />
              <el-option label="仅教师" value="TEACHER" />
            </el-select>
            <el-select class="app-filter-field" :model-value="filterText('category')" placeholder="全部类别" clearable @change="onCategoryChange">
              <el-option label="全部类别" value="" />
              <el-option v-for="category in categoryOptions" :key="category" :label="categoryLabel(category)" :value="category" />
            </el-select>
            <el-select class="app-filter-field" :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
              <el-option label="编号" value="id" />
              <el-option label="标题" value="title" />
              <el-option label="创建时间" value="createdAt" />
            </el-select>
          </div>
          <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
        </div>
      </AppToolbarCard>
    </div>

    <section class="materials-console">
        <header class="materials-console__header">
          <div>
            <h2>资料明细</h2>
            <p>按文件、范围与说明直接执行下载、编辑和删除。</p>
          </div>
        </header>

      <div v-loading="loading" class="materials-list-shell app-list-table">
        <template v-if="p.rows.value.length">
          <div class="app-list-head" role="row">
            <span class="app-list-index" role="columnheader">序号</span>
            <span role="columnheader"></span>
            <span role="columnheader">资料名称</span>
            <span role="columnheader">操作</span>
          </div>
          <article v-for="(row, index) in p.rows.value" :key="row.id" class="material-row app-list-row">
            <span class="app-list-index">{{ indexWithPage(p.page.value, p.pageSize.value)(index) }}</span>
            <div :class="['material-row__icon', `material-row__icon--${fileTone(row.fileName)}`]">
              <span class="material-symbols-outlined">{{ fileIcon(row.fileName) }}</span>
            </div>

            <div class="material-row__primary">
              <div class="material-row__title-line">
                <h3 class="app-table-title-cell" :title="row.title">{{ row.title }}</h3>
                <span class="material-chip material-chip--category">{{ categoryLabel(row.category) }}</span>
                <span :class="['material-chip', row.visibility === 'ALL' ? 'material-chip--public' : 'material-chip--teacher']">
                  <span class="material-chip__dot"></span>
                  {{ visibilityLabel(row.visibility) }}
                </span>
              </div>
              <p class="material-row__description">{{ row.description || '暂无资料说明' }}</p>
              <div class="material-row__meta">
                <span>
                  <span class="material-symbols-outlined">attach_file</span>
                  {{ row.fileName }}
                </span>
              </div>
            </div>

            <div class="material-row__actions app-action-cell">
              <el-button type="primary" plain @click="download(row.id, row.fileName)">下载</el-button>
              <el-button @click="openEditDialog(row)">编辑资料信息</el-button>
              <el-button link type="danger" @click="remove(row.id)">删除</el-button>
            </div>
          </article>
        </template>
        <AppEmptyState v-else :description="emptyDescription('noData', '匹配资料')" />
      </div>
      <AppListPagination
        :page="p.page.value"
        :page-size="p.pageSize.value"
        :total="p.total.value"
        @update:page="value => { p.page.value = value; void p.load() }"
        @size-change="value => p.onPageSizeChange(value)"
      />
    </section>

    <AppDialog
      v-model="uploadDialogVisible"
      size="lg"
      title="上传教学资料"
      description="补充资料标题、类别、说明和可见范围。"
      destroy-on-close
    >
      <div class="materials-dialog__shell">
        <section class="materials-dialog__context-grid">
          <article class="materials-dialog__context-card">
            <span class="materials-dialog__label">可见范围说明</span>
            <strong>{{ visibilityLabel(uploadForm.visibility) }}</strong>
            <p>{{ visibilityHint(uploadForm.visibility) }}</p>
          </article>
          <article class="materials-dialog__context-card">
            <span class="materials-dialog__label">上传状态</span>
            <strong>{{ selectedFile ? selectedFile.name : '尚未选择文件' }}</strong>
            <p>{{ selectedFile ? '文件已就绪，保存后将写入资料台账。' : '请先选择一个本地文件，再执行上传。' }}</p>
          </article>
        </section>

        <el-form class="materials-dialog__form" label-position="top">
          <section class="materials-dialog__group">
              <div class="materials-dialog__group-title">资料信息</div>
            <div class="materials-dialog__grid materials-dialog__grid--2col">
              <el-form-item label="资料标题"><el-input v-model="uploadForm.title" placeholder="例如：实验一讲义" /></el-form-item>
              <el-form-item label="资料类别">
                <el-select v-model="uploadForm.category" placeholder="请选择资料类别">
                  <el-option v-for="category in materialCategoryOptions" :key="`upload-${category}`" :label="categoryLabel(category)" :value="category" />
                </el-select>
              </el-form-item>
              <el-form-item label="学科" required>
                <el-select v-model="uploadForm.subjectId" placeholder="请选择学科">
                  <el-option v-for="item in subjectOptions" :key="item.id" :label="item.name" :value="item.id" />
                </el-select>
              </el-form-item>
            </div>
            <el-form-item label="资料说明"><el-input v-model="uploadForm.description" type="textarea" :rows="4" placeholder="补充适用章节、投放对象或使用方式" /></el-form-item>
          </section>

          <section class="materials-dialog__group">
            <div class="materials-dialog__group-title">发布控制</div>
            <div class="materials-dialog__grid materials-dialog__grid--2col">
              <el-form-item label="可见范围">
                <el-select v-model="uploadForm.visibility" placeholder="请选择可见范围">
                  <el-option label="全体可见" value="ALL" />
                  <el-option label="仅教师" value="TEACHER" />
                </el-select>
              </el-form-item>
              <el-form-item label="上传文件">
                <input class="materials-dialog__file-input" type="file" @change="handleFileChange" />
              </el-form-item>
            </div>
          </section>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="uploadDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="uploading" @click="submitUpload">上传资料</el-button>
      </template>
    </AppDialog>

    <AppDialog
      v-model="editDialogVisible"
      size="lg"
      title="编辑资料信息"
      description="更新标题、类别、说明和可见范围，不修改资料文件。"
      destroy-on-close
    >
      <div class="materials-dialog__shell">
        <section class="materials-dialog__context-grid">
          <article class="materials-dialog__context-card">
            <span class="materials-dialog__label">当前可见范围</span>
            <strong>{{ visibilityLabel(editForm.visibility) }}</strong>
            <p>{{ visibilityHint(editForm.visibility) }}</p>
          </article>
          <article class="materials-dialog__context-card">
            <span class="materials-dialog__label">维护目标</span>
            <strong>统一资料台账字段</strong>
            <p>建议优先补齐说明和类别，让教师端与学生端检索语义保持一致。</p>
          </article>
        </section>

        <el-form class="materials-dialog__form" label-position="top">
          <section class="materials-dialog__group">
              <div class="materials-dialog__group-title">资料信息</div>
            <div class="materials-dialog__grid materials-dialog__grid--2col">
              <el-form-item label="资料标题"><el-input v-model="editForm.title" placeholder="例如：实验一讲义" /></el-form-item>
              <el-form-item label="资料类别">
                <el-select v-model="editForm.category" placeholder="请选择资料类别">
                  <el-option v-for="category in materialCategoryOptions" :key="`edit-${category}`" :label="categoryLabel(category)" :value="category" />
                </el-select>
              </el-form-item>
              <el-form-item label="学科" :required="false">
                <el-select v-model="editForm.subjectId" placeholder="保持原值">
                  <el-option label="保持原值" :value="0" />
                  <el-option v-for="item in subjectOptions" :key="item.id" :label="item.name" :value="item.id" />
                </el-select>
              </el-form-item>
            </div>
            <el-form-item label="资料说明"><el-input v-model="editForm.description" type="textarea" :rows="4" placeholder="补充适用章节、投放对象或使用方式" /></el-form-item>
            <el-form-item label="可见范围">
              <el-select v-model="editForm.visibility" placeholder="请选择可见范围">
                <el-option label="全体可见" value="ALL" />
                <el-option label="仅教师" value="TEACHER" />
              </el-select>
            </el-form-item>
          </section>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitEdit">保存修改</el-button>
      </template>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { deleteMaterial, downloadMaterial, listMaterials, updateMaterial, uploadMaterial } from '@/api/materials';
import { listSubjects } from '@/api/admin';
import type { AdminSubject } from '@/types/admin';
import type { MaterialItem, MaterialVisibility } from '@/types/material';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import { usePagedList } from '@/composables/usePagedList';
import { indexWithPage } from '@/utils/tableIndex';

const loading = ref(false);
const uploading = ref(false);
const saving = ref(false);
const uploadDialogVisible = ref(false);
const editDialogVisible = ref(false);
const editingId = ref<number | null>(null);
const selectedFile = ref<File | null>(null);
const rows = ref<MaterialItem[]>([]);
const p = usePagedList<MaterialItem>({
  fetch: async query => {
    const result = await listMaterials(query);
    rows.value = result.list;
    return result;
  },
  defaultSortBy: 'id',
});
const filterText = (key: string): string => {
  const value = p.filters.value[key];
  return typeof value === 'string' ? value : '';
};

const uploadForm = reactive({
  title: '',
  category: 'COURSE',
  description: '',
  visibility: 'ALL' as MaterialVisibility,
  subjectId: 0,
});

const subjectOptions = ref<AdminSubject[]>([]);
const fetchSubjects = async () => {
  subjectOptions.value = await listSubjects('ACTIVE');
  uploadForm.subjectId = subjectOptions.value[0]?.id ?? 0;
};

const editForm = reactive({
  title: '',
  category: 'COURSE',
  description: '',
  visibility: 'ALL' as MaterialVisibility,
  subjectId: 0,
});

const materialCategoryOptions = ['COURSE', 'LECTURE', 'LAB', 'HOMEWORK', 'EXAM', 'NOTICE'];

const publicCount = computed(() => p.rows.value.filter(row => row.visibility === 'ALL').length);
const teacherOnlyCount = computed(() => p.rows.value.filter(row => row.visibility === 'TEACHER').length);

const categoryOptions = computed(() => {
  const categories = p.rows.value.map(row => row.category.trim()).filter(Boolean);
  const extraCategories = [...new Set(categories)].filter(category => !materialCategoryOptions.includes(category));
  return [...materialCategoryOptions, ...extraCategories];
});

const activeVisibilityLabel = computed(() => {
  const value = filterText('visibility');
  return value ? visibilityLabel(value as MaterialVisibility) : '全部可见范围';
});
const activeCategoryLabel = computed(() => {
  const value = filterText('category');
  return value ? categoryLabel(value) : '全部类别';
});

const fetchData = async () => {
  loading.value = true;
  try {
    await p.load();
    rows.value = p.rows.value;
  } finally {
    loading.value = false;
  }
};

const onFilterInput = (key: string, value: unknown) => {
  p.setFilter(key, typeof value === 'string' && value ? value : undefined);
  void p.onFilterChange();
};
const onKeywordInput = (value: string) => onFilterInput('keyword', value);
const onVisibilityChange = (value: unknown) => onFilterInput('visibility', value);
const onCategoryChange = (value: unknown) => onFilterInput('category', value);
const onSortByChange = (value: unknown) => {
  if (typeof value !== 'string') return;
  void p.onSortChange({ prop: value, order: p.sortDir.value === 'asc' ? 'ascending' : 'descending' });
};

const resetUploadForm = () => {
  uploadForm.title = '';
  uploadForm.category = 'COURSE';
  uploadForm.description = '';
  uploadForm.visibility = 'ALL';
  uploadForm.subjectId = subjectOptions.value[0]?.id ?? 0;
  selectedFile.value = null;
};

const resetFilters = () => {
  p.setFilter('keyword', '');
  p.setFilter('visibility', undefined);
  p.setFilter('category', undefined);
  void p.onFilterChange();
};

const openUploadDialog = () => {
  resetUploadForm();
  uploadDialogVisible.value = true;
};

const handleFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement;
  selectedFile.value = input.files?.[0] ?? null;
};

const submitUpload = async () => {
  if (!selectedFile.value) {
    ElMessage.warning('请选择要上传的文件');
    return;
  }
  // 新建必填：学科列表为空或加载失败时本地拦截，不带 subjectId=0 提交
  if (!uploadForm.subjectId) {
    ElMessage.warning('请先在学科管理中启用至少一个 ACTIVE 学科');
    return;
  }

  uploading.value = true;
  try {
    await uploadMaterial({ ...uploadForm, file: selectedFile.value });
    ElMessage.success('资料上传成功');
    uploadDialogVisible.value = false;
    await fetchData();
  } finally {
    uploading.value = false;
  }
};

const openEditDialog = (row: MaterialItem) => {
  editingId.value = row.id;
  editForm.title = row.title;
  editForm.category = row.category;
  editForm.description = row.description;
  editForm.visibility = row.visibility;
  // 详情不含 subjectId；编辑态默认「保持原值」
  editForm.subjectId = 0;
  editDialogVisible.value = true;
};

const submitEdit = async () => {
  if (!editingId.value) {
    return;
  }

  saving.value = true;
  try {
    // 编辑态选中「保持原值」时省略 subjectId，避免覆盖历史 NULL / 原学科
    const { subjectId, ...rest } = editForm;
    await updateMaterial(editingId.value, subjectId ? { ...editForm } : rest);
    ElMessage.success('资料信息更新成功');
    editDialogVisible.value = false;
    await fetchData();
  } finally {
    saving.value = false;
  }
};

const remove = async (id: number) => {
  await ElMessageBox.confirm('删除后无法恢复，是否继续？', '删除确认', { type: 'warning' });
  await deleteMaterial(id);
  ElMessage.success('资料删除成功');
  await fetchData();
};

const download = async (id: number, fileName: string) => {
  try {
    await downloadMaterial(id, fileName);
  } catch {
    ElMessage.error('资料下载失败，请稍后重试');
  }
};

const visibilityLabel = (visibility: MaterialVisibility) => (visibility === 'ALL' ? '全体可见' : '仅教师');

const visibilityHint = (visibility: MaterialVisibility) => (visibility === 'ALL' ? '学生与教师均可下载' : '仅教师工作台可见');

const categoryLabel = (category: string) => {
  const normalized = category.trim();
  if (!normalized) {
    return '未分类';
  }

  const dictionary: Record<string, string> = {
    COURSE: '课程资料',
    LECTURE: '课件讲义',
    LAB: '实验附件',
    HOMEWORK: '作业材料',
    EXAM: '考试文档',
    NOTICE: '通知公告',
  };

  return dictionary[normalized] ?? normalized;
};

const fileIcon = (fileName: string) => {
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith('.pdf')) {
    return 'picture_as_pdf';
  }
  if (lowerName.endsWith('.ppt') || lowerName.endsWith('.pptx')) {
    return 'slideshow';
  }
  if (lowerName.endsWith('.doc') || lowerName.endsWith('.docx')) {
    return 'description';
  }
  if (lowerName.endsWith('.xls') || lowerName.endsWith('.xlsx')) {
    return 'table_chart';
  }
  if (lowerName.endsWith('.zip') || lowerName.endsWith('.rar') || lowerName.endsWith('.7z')) {
    return 'folder_zip';
  }
  if (lowerName.endsWith('.png') || lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.gif')) {
    return 'image';
  }
  return 'draft';
};

const fileTone = (fileName: string) => {
  const icon = fileIcon(fileName);
  if (icon === 'picture_as_pdf') {
    return 'red';
  }
  if (icon === 'slideshow') {
    return 'orange';
  }
  if (icon === 'table_chart') {
    return 'emerald';
  }
  if (icon === 'folder_zip') {
    return 'violet';
  }
  if (icon === 'image') {
    return 'cyan';
  }
  return 'blue';
};

onMounted(() => {
  void fetchSubjects().catch(() => { subjectOptions.value = []; });
  void fetchData();
});
</script>

<style scoped>
.materials-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-4xl);
}

.materials-meta {
  row-gap: var(--space-2xl);
}

.materials-console {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
}

.materials-toolbar-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-4xl);
}

.materials-toolbar-card__main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-4);
  flex-wrap: wrap;
}

.toolbar-search {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.toolbar-search > .material-symbols-outlined {
  width: var(--size-36);
  height: var(--size-36);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-lg);
  background: var(--color-info-soft);
  color: var(--color-brand-student-border);
  flex-shrink: 0;
}

.toolbar-search :deep(.el-input__wrapper) {
  min-height: var(--size-40);
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
}

.toolbar-filters {
  display: flex;
  flex: 0 1 auto;
  gap: var(--space-3);
  flex-wrap: nowrap;
}

.toolbar-filters :deep(.el-select__wrapper) {
  min-height: var(--size-40);
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
}

.toolbar-divider {
  width: var(--size-1);
  height: var(--size-12);
  background: var(--color-border-strong);
}

.materials-console {
  padding: var(--space-4);
}

.materials-console__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-4);
  margin-bottom: var(--space-3);
  padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--color-slate-100);
}

.materials-console__header h2 {
  margin: 0;
  color: var(--color-text-primary);
}

.materials-console__header p {
  margin: var(--space-1) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.materials-list-shell {
  --app-list-columns: var(--list-columns-materials-teacher);
  min-height: var(--size-160);
}

.material-row__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--size-44);
  height: var(--size-44);
  border-radius: var(--radius-xl);
}

.material-row__icon .material-symbols-outlined {
  font-size: var(--font-size-2xl);
}

.material-row__icon--red { background: var(--color-danger-soft); color: var(--color-danger-strong); }
.material-row__icon--orange { background: var(--color-warning-soft); color: var(--color-orange-600); }
.material-row__icon--emerald { background: var(--color-status-active-soft); color: var(--color-emerald-600); }
.material-row__icon--violet { background: var(--color-brand-admin-soft); color: var(--color-brand-admin); }
.material-row__icon--cyan { background: var(--color-teal-50); color: var(--color-cyan-600); }
.material-row__icon--blue { background: var(--color-info-soft); color: var(--color-brand-student-border); }

.material-row__primary {
  min-width: 0;
}

.material-row__title-line {
  display: flex;
  align-items: center;
  gap: var(--space-2xl);
  flex-wrap: wrap;
}

.material-row__title-line h3 {
  margin: 0;
  color: var(--color-text-primary);
}

.material-row__description {
  margin: var(--space-md) 0 0;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-caption);
  color: var(--color-text-secondary);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  overflow: hidden;
}

.material-row__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-top: var(--space-2);
}

.material-row__meta span {
  display: inline-flex;
  align-items: center;
  gap: var(--space-md);
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.material-row__meta .material-symbols-outlined {
  font-size: var(--font-size-lg);
}

.material-row__visibility {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  align-items: flex-start;
}

.material-row__visibility small {
  color: var(--color-text-muted);
  line-height: var(--line-height-heading);
  font-size: var(--font-size-sm);
}

.material-row__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.material-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-md) var(--space-2xl);
  border-radius: var(--radius-pill);
  font-size: var(--font-size-xs);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-wide);
}

.material-chip--category {
  background: var(--color-info-soft);
  color: var(--color-info);
}

.material-chip--public {
  background: var(--color-status-active-soft);
  color: var(--color-emerald-700);
}

.material-chip--teacher {
  background: var(--color-warning-soft);
  color: var(--color-warning-strong);
}

.material-chip__dot {
  width: var(--size-7);
  height: var(--size-7);
  border-radius: 50%;
  background: currentColor;
}

.materials-dialog__shell {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.materials-dialog__context-card,
.materials-dialog__group {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}

.materials-dialog__label {
  color: var(--color-brand-student-border);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.materials-dialog__context-grid,
.materials-dialog__grid--2col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4xl);
}

.materials-dialog__context-card,
.materials-dialog__group {
  padding: var(--space-5xl);
}

.materials-dialog__context-card strong {
  display: block;
  margin-top: var(--space-2);
  color: var(--color-text-primary);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
}

.materials-dialog__context-card p {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.materials-dialog__group-title {
  margin-bottom: var(--space-4xl);
  color: var(--color-text-primary);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
}

.materials-dialog__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.materials-dialog__form :deep(.el-form-item) {
  margin-bottom: 0;
}

.materials-dialog__form :deep(.el-form-item__label) {
  margin-bottom: var(--space-2);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.materials-dialog__form :deep(.el-input__wrapper),
.materials-dialog__form :deep(.el-select__wrapper),
.materials-dialog__form :deep(.el-textarea__inner) {
  border-radius: var(--radius-md);
  box-shadow: 0 0 0 1px var(--color-border) inset;
  background: var(--color-bg-app);
}

.materials-dialog__file-input {
  width: 100%;
  min-height: var(--size-42);
  padding: var(--space-2xl) var(--space-3);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-info-soft);
  color: var(--color-text-secondary);
}

@media (max-width: 1280px) {
  .app-list-head,
  .app-list-row {
    --app-list-columns: var(--list-columns-icon-narrow);
  }

  .material-row__actions {
    justify-content: flex-start;
  }
}

@media (max-width: 900px) {
  .materials-console__header {
    flex-direction: column;
    align-items: flex-start;
  }

  .materials-toolbar-card__main {
    flex-wrap: wrap;
    align-items: center;
  }

  .toolbar-filters {
    flex-wrap: wrap;
  }
}

@media (max-width: 640px) {
  .materials-console {
    padding: var(--space-5xl);
    border-radius: var(--radius-xl);
  }

  .material-row__actions {
    justify-content: flex-start;
  }

  .materials-dialog__context-grid,
  .materials-dialog__grid--2col {
    grid-template-columns: 1fr;
  }
}
</style>
