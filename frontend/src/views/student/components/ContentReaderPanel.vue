<template>
  <div class="workbench-page content-reader">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>学习内容</h1>
          </div>
        </div>
      </section>
    </div>
    <div class="content-reader__layout">
      <aside class="content-reader__sidebar">
        <AppEmptyState v-if="reader.groups.value.length === 0" :description="emptyDescription('noData', '布置的学习内容')" />
        <div v-for="group in reader.groups.value" :key="group.assignmentGroupId" class="content-reader__group">
          <div class="content-reader__group-title">{{ group.coursewareTitle }}</div>
          <div class="content-reader__sections">
            <button
              v-for="section in group.sections"
              :key="section.sectionId"
              type="button"
              :class="[
                'content-reader__section',
                { 'content-reader__section--active': isActive(group.coursewareId, section.sectionId) },
              ]"
              @click="onSelect(group, section.sectionId)"
            >
              {{ section.heading }}
            </button>
          </div>
        </div>
      </aside>

      <section class="content-reader__main" v-loading="reader.loading.value">
        <AppEmptyState v-if="!reader.sectionContent.value" :description="emptyDescription('noSelection')" />
        <template v-else>
          <h2 class="content-reader__title">{{ reader.sectionContent.value.heading }}</h2>
          <div ref="readerRef" class="content-reader__math">
            <p
              v-for="(paragraph, paragraphIndex) in paragraphs"
              :key="paragraphIndex"
              :class="['content-reader__paragraph', `content-reader__paragraph--${paragraph.class}`]"
            >
              <template v-for="(sentence, sentenceIndex) in paragraph.sentences" :key="sentenceIndex">
                <span class="content-reader__sentence">{{ sentence.text }}</span>
                <img
                  v-if="imageUrls[sentence.image]"
                  class="content-reader__image"
                  :src="imageUrls[sentence.image]"
                  alt="课件插图"
                />
                <audio
                  v-if="audioUrls[sentence.audio]"
                  controls
                  class="content-reader__audio"
                  :src="audioUrls[sentence.audio]"
                />
              </template>
            </p>
            <p v-if="paragraphs.length === 0" class="content-reader__empty">本小节暂无正文</p>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { computed, inject, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import { parseParagraphs, studentContentKey } from '@/composables/useStudentContent';
import type { StudentAssignmentGroup } from '@/types/studentContent';

const reader = inject(studentContentKey)!;
const readerRef = ref<HTMLElement | null>(null);
const imageUrls = ref<Record<string, string>>({});
const audioUrls = ref<Record<string, string>>({});
const generation = ref(0);

const paragraphs = computed(() => parseParagraphs(reader.sectionContent.value?.contentJson));

const isActive = (coursewareId: number, sectionId: number) => {
  const active = reader.activeSection.value;
  return active?.coursewareId === coursewareId && active.sectionId === sectionId;
};

const onSelect = (group: StudentAssignmentGroup, sectionId: number) => {
  reader.activeGroup.value = group;
  void reader.openSection(group.coursewareId, sectionId);
};

watch(
  () => reader.sectionContent.value,
  async (content) => {
    imageUrls.value = {};
    audioUrls.value = {};
    const snapshot = ++generation.value;
    if (!content) {
      return;
    }
    const imagePaths = new Set<string>();
    const audioPaths = new Set<string>();
    for (const paragraph of parseParagraphs(content.contentJson)) {
      for (const sentence of paragraph.sentences) {
        if (sentence.image) {
          imagePaths.add(sentence.image);
        }
        if (sentence.audio) {
          audioPaths.add(sentence.audio);
        }
      }
    }
    const nextImages: Record<string, string> = {};
    for (const path of imagePaths) {
      nextImages[path] = await reader.readAssetFor(path);
    }
    if (snapshot !== generation.value) {
      return;
    }
    imageUrls.value = nextImages;
    const nextAudios: Record<string, string> = {};
    for (const path of audioPaths) {
      nextAudios[path] = await reader.readAssetFor(path);
    }
    if (snapshot !== generation.value) {
      return;
    }
    audioUrls.value = nextAudios;
    await nextTick();
    if (snapshot !== generation.value) {
      return;
    }
    await reader.typeset(readerRef.value);
  },
);

onBeforeUnmount(() => {
  reader.releaseUrls();
});
</script>

<style scoped>
.content-reader__layout {
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
}

.content-reader__sidebar {
  width: var(--content-reader-sidebar-width);
  flex-shrink: 0;
}

.content-reader__group {
  margin-bottom: var(--space-2xl);
}

.content-reader__group-title {
  margin-bottom: var(--space-1);
  font-weight: 600;
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
}

.content-reader__sections {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
  padding-left: var(--space-2xl);
}

.content-reader__section {
  border: none;
  background: transparent;
  text-align: left;
  padding: var(--space-xs) var(--space-md);
  border-radius: var(--radius-sm);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
  cursor: pointer;
}

.content-reader__section:hover {
  background: var(--color-bg-app);
}

.content-reader__section--active {
  font-weight: 700;
  color: var(--color-brand-teacher);
  background: var(--color-status-active-soft);
}

.content-reader__main {
  flex: 1;
  min-width: 0;
  padding: var(--space-1) var(--space-4) var(--space-6);
}

.content-reader__title {
  margin: 0 0 var(--space-4);
  font-size: var(--font-size-2xl);
}

.content-reader__math {
  line-height: var(--line-height-body);
}

.content-reader__paragraph {
  margin: 0 0 var(--space-3);
  line-height: var(--line-height-body);
}

.content-reader__paragraph--tip {
  padding-left: var(--space-2xl);
  border-left: 3px solid var(--color-ep-warning);
}

.content-reader__paragraph--example {
  padding-left: var(--space-2xl);
  border-left: 3px solid var(--color-ep-primary);
}

.content-reader__paragraph--note {
  color: var(--color-slate-500);
}

.content-reader__sentence {
  margin-right: var(--space-md);
}

.content-reader__image {
  display: block;
  max-width: 100%;
  margin: var(--space-2) 0;
}

.content-reader__audio {
  display: block;
  width: 100%;
  max-width: 420px;
  margin: var(--space-2) 0;
}

.content-reader__empty {
  color: var(--el-color-info);
}
</style>
