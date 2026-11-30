<template>
  <div class="student-materials-page workbench-page">
    <section class="workbench-header student-materials-header">
      <div class="workbench-header__top">
        <div class="workbench-header__main">
          <h1>课程资料工作区</h1>
          <p>优先查看最新更新、按类别快速筛选，并在同一页面完成资料判断与下载。</p>
        </div>
      </div>

      <div class="workbench-meta student-materials-meta">
        <span class="workbench-meta__item"><strong>{{ p.total.value }}</strong> 当前筛出</span>
        <span class="workbench-meta__item"><strong>{{ p.rows.value.length }}</strong> 当前页资料</span>
        <span class="workbench-meta__item">{{ activeCategoryLabel }}</span>
        <span class="workbench-meta__item">公开资料</span>
      </div>
    </section>

    <section class="student-materials-updates">
      <div class="student-materials-section-head">
        <div class="student-materials-section-head__title-block">
          <div class="student-materials-section-head__eyebrow">最近更新</div>
          <div class="student-materials-section-head__headline">
            <h2>最近更新</h2>
            <span class="student-materials-section-head__count">{{ highlightedRows.length }} 份</span>
          </div>
          <p class="student-materials-section-head__desc">优先展示最新可见资料，并保留一键下载入口。</p>
        </div>
        <span class="student-materials-section-head__hint">压缩展示，避免挤占资料列表区域</span>
      </div>

      <div class="student-materials-updates__grid">
        <article v-for="row in highlightedRows" :key="row.id" class="update-card">
          <div class="update-card__leading">
            <div :class="['update-card__icon', `update-card__icon--${fileTone(row)}`]">
              <span class="material-symbols-outlined">{{ fileIcon(row) }}</span>
            </div>

            <div class="update-card__body">
              <div class="update-card__topline">
                <h3>{{ row.title }}</h3>
                <span class="update-card__badge">最新</span>
              </div>
              <p>{{ row.description || '可直接下载查看的课程资料。' }}</p>
              <div class="update-card__meta">
                <span>{{ row.category || '未分类资料' }}</span>
                <span>{{ fileExtensionLabel(row.fileName) }}</span>
                <span>{{ visibilityLabel(row.visibility) }}</span>
              </div>
            </div>
          </div>

          <el-button class="update-card__button" type="primary" plain @click="download(row.id, row.fileName)">
            <span class="material-symbols-outlined">download</span>
            下载资料
          </el-button>
        </article>
      </div>
    </section>

    <section class="student-materials-toolbar">
      <div class="student-materials-toolbar__main">
        <div class="student-materials-search">
          <span class="material-symbols-outlined">filter_list</span>
          <el-input :model-value="filterText('keyword')" placeholder="按资料名称、类别或说明筛选" clearable @input="onKeywordInput" />
        </div>

        <div class="student-materials-toolbar__filters">
          <el-select :model-value="filterText('category')" placeholder="全部类别" clearable @change="onCategoryChange">
            <el-option label="全部类别" value="" />
            <el-option v-for="category in categoryOptions" :key="category" :label="category" :value="category" />
          </el-select>
          <el-select :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
            <el-option label="编号" value="id" />
            <el-option label="标题" value="title" />
            <el-option label="创建时间" value="createdAt" />
          </el-select>
        </div>
      </div>

      <div class="student-materials-toolbar__meta">
        <span>共 {{ p.total.value }} 份公开资料</span>
        <span class="student-materials-toolbar__divider"></span>
        <span>当前页 {{ p.rows.value.length }} 份</span>
        <span class="student-materials-toolbar__divider"></span>
        <span>当前排序：{{ p.sortBy.value }}（{{ p.sortDir.value === 'asc' ? '升序' : '降序' }}）</span>
        <span class="student-materials-toolbar__divider"></span>
        <span>{{ currentFilterSummary }}</span>
        <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
      </div>
    </section>

    <section class="student-materials-list" v-loading="loading">
      <template v-if="p.rows.value.length">
        <article v-for="row in p.rows.value" :key="row.id" class="material-row-card">
          <div :class="['material-row-card__icon', `material-row-card__icon--${fileTone(row)}`]">
            <span class="material-symbols-outlined">{{ fileIcon(row) }}</span>
          </div>

          <div class="material-row-card__main">
            <div class="material-row-card__title-line">
              <div>
                <h3>{{ row.title }}</h3>
                <p>{{ row.description || '当前资料未提供额外说明，请结合文件名与类别判断后下载。' }}</p>
              </div>
              <span class="material-row-card__tag">{{ requirementLabel(row) }}</span>
            </div>

            <div class="material-row-card__meta">
              <span>
                <span class="material-symbols-outlined">school</span>
                {{ row.category || '未分类资料' }}
              </span>
              <span>
                <span class="material-symbols-outlined">description</span>
                {{ row.fileName }}
              </span>
              <span>
                <span class="material-symbols-outlined">visibility</span>
                {{ visibilityLabel(row.visibility) }}
              </span>
            </div>
          </div>

          <div class="material-row-card__actions">
            <div class="material-row-card__action-text">
              <strong>{{ fileExtensionLabel(row.fileName) }}</strong>
              <small>可直接下载到本地学习</small>
            </div>
            <el-button type="primary" @click="download(row.id, row.fileName)">
              <span class="material-symbols-outlined">download</span>
              下载资料
            </el-button>
          </div>
        </article>
      </template>

      <AppEmptyState v-else description="暂无匹配资料" />
    </section>

    <AppListPagination
      :page="p.page.value"
      :page-size="p.pageSize.value"
      :total="p.total.value"
      @update:page="value => { p.page.value = value; void p.load() }"
      @size-change="value => p.onPageSizeChange(value)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { ElMessage } from 'element-plus';
import { downloadMaterial, listMaterials } from '@/api/materials';
import type { MaterialItem, MaterialVisibility } from '@/types/material';
import { usePagedList } from '@/composables/usePagedList';

const loading = ref(false);
const p = usePagedList<MaterialItem>({
  fetch: listMaterials,
  defaultSortBy: 'id',
  defaultSortDir: 'desc',
});
const filterText = (key: string): string => {
  const value = p.filters.value[key];
  return typeof value === 'string' ? value : '';
};

const categoryOptions = computed(() => Array.from(new Set(p.rows.value.map(item => item.category).filter(Boolean))));

const highlightedRows = computed(() => p.rows.value.slice(0, 3));

const activeCategoryLabel = computed(() => filterText('category') || '全部类别');
const currentFilterSummary = computed(() => {
  if (!filterText('keyword').trim() && !filterText('category')) {
    return `当前展示 ${p.total.value} 份资料`;
  }

  return `筛出 ${p.total.value} 份资料`;
});

const visibilityLabel = (visibility: MaterialVisibility) => (visibility === 'ALL' ? '公开可见' : '教师可见');

const fileExtensionLabel = (fileName: string) => {
  const extension = fileName.split('.').pop()?.trim();
  return extension ? extension.toUpperCase() : '文件';
};

const fileIcon = (row: MaterialItem) => {
  const extension = fileExtensionLabel(row.fileName);
  if (extension === 'PDF') return 'picture_as_pdf';
  if (['PPT', 'PPTX', 'KEY'].includes(extension)) return 'slideshow';
  if (['MP4', 'AVI', 'MOV', 'WMV', 'MKV'].includes(extension)) return 'movie';
  if (['XLS', 'XLSX', 'CSV'].includes(extension)) return 'table_chart';
  if (['ZIP', 'RAR', '7Z'].includes(extension)) return 'folder_zip';
  return 'article';
};

const fileTone = (row: MaterialItem) => {
  const icon = fileIcon(row);
  if (icon === 'picture_as_pdf') return 'red';
  if (icon === 'slideshow') return 'blue';
  if (icon === 'movie') return 'indigo';
  if (icon === 'table_chart') return 'amber';
  if (icon === 'folder_zip') return 'slate';
  return 'teal';
};

const requirementLabel = (row: MaterialItem) => (row.description?.trim() ? '课程资料' : '待查看');

const download = async (id: number, fileName: string) => {
  try {
    await downloadMaterial(id, fileName);
  } catch {
    ElMessage.error('资料下载失败，请稍后重试');
  }
};

const onFilterInput = (key: string, value: unknown) => {
  p.setFilter(key, typeof value === 'string' && value ? value : undefined);
  void p.onFilterChange();
};
const onKeywordInput = (value: string) => onFilterInput('keyword', value);
const onCategoryChange = (value: unknown) => onFilterInput('category', value);
const onSortByChange = (value: unknown) => {
  if (typeof value !== 'string') return;
  void p.onSortChange({ prop: value, order: p.sortDir.value === 'asc' ? 'ascending' : 'descending' });
};

const resetFilters = () => {
  p.setFilter('keyword', '');
  p.setFilter('category', undefined);
  void p.onFilterChange();
};

const fetchData = async () => {
  loading.value = true;
  try {
    await p.load();
  } finally {
    loading.value = false;
  }
};

onMounted(fetchData);
</script>

<style scoped>
.student-materials-page {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.student-materials-hero,
.student-materials-toolbar,
.materials-summary-card,
.material-row-card,
.update-card {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
}

.student-materials-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(260px, 0.55fr);
  gap: 18px;
  padding: 30px 32px;
  border-radius: 16px;
  background: radial-gradient(circle at top right, rgba(45, 212, 191, 0.18), transparent 28%),
    linear-gradient(135deg, rgba(255, 255, 255, 0.96), rgba(240, 253, 250, 0.96));
}

.student-materials-hero__eyebrow,
.student-materials-section-head__eyebrow,
.materials-summary-card__label {
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.student-materials-hero__eyebrow {
  color: var(--color-brand-teacher);
}

.student-materials-hero h1,
.student-materials-section-head h2,
.update-card h3,
.material-row-card h3 {
  margin: 0;
  font-family: 'DM Sans', sans-serif;
  color: var(--color-text-primary);
}

.student-materials-hero h1 {
  margin-top: 10px;}

.student-materials-hero p,
.student-materials-hero__panel p,
.update-card p,
.material-row-card p,
.materials-summary-card__desc,
.student-materials-section-head__hint {
  color: var(--color-text-muted);
  line-height: var(--line-height-body);
}

.student-materials-hero p {
  margin: 12px 0 0;
  max-width: 760px;
  font-size: var(--font-size-lg);
}

.student-materials-hero__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 22px;
}

.student-materials-hero__meta-item {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 16px;
  background: rgba(15, 118, 110, 0.08);
  color: var(--color-brand-teacher);
}

.student-materials-hero__meta-item--soft {
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(204, 251, 241, 0.95);
}

.student-materials-hero__meta-item .material-symbols-outlined {
  font-size: 24px;
}

.student-materials-hero__meta-item strong {
  display: block;
  font-size: var(--font-size-2xl);
}

.student-materials-hero__meta-item small {
  color: #4b5563;
}

.student-materials-hero__panel {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding: 20px;
  border-radius: 16px;
  background: linear-gradient(135deg, var(--color-brand-teacher), #115e59);
  color: var(--color-text-inverse);
}

.student-materials-hero__panel strong,
.student-materials-hero__panel p {
  color: var(--color-text-inverse);
}

.student-materials-hero__panel-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.16);
}

.student-materials-updates {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.student-materials-section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
}

.student-materials-section-head__title-block {
  min-width: 0;
}

.student-materials-section-head__eyebrow {
  color: var(--color-text-placeholder);
}

.student-materials-section-head__headline {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
}
.student-materials-section-head__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--color-status-active-soft);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
}

.student-materials-section-head__desc {
  margin: 6px 0 0;
  font-size: var(--font-size-base);
  color: var(--color-text-muted);
}

.student-materials-section-head__hint {
  font-size: var(--font-size-base);
  white-space: nowrap;
}

.student-materials-updates__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.update-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  min-height: 0;
  padding: 16px 18px;
  border-radius: 16px;
}

.update-card__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 9px;
  border-radius: 999px;
  background: #d1fae5;
  color: #047857;
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
}

.update-card__icon,
.material-row-card__icon {
  display: grid;
  place-items: center;
  width: 50px;
  height: 50px;
  border-radius: 16px;
  flex-shrink: 0;
}

.update-card__icon .material-symbols-outlined,
.material-row-card__icon .material-symbols-outlined {
  font-size: var(--font-size-3xl);
}

.update-card__leading {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
  flex: 1;
}

.update-card__body {
  flex: 1;
  min-width: 0;
}

.update-card__topline {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.update-card p {
  margin: 6px 0 0;
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.update-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.update-card__meta span {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--color-bg-app);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.update-card__button {
  flex-shrink: 0;
  justify-content: center;
  min-height: 38px;
  padding-inline: 14px;
  border-radius: 999px;
  color: var(--color-brand-teacher);
  font-weight: 700;
}

.update-card__button :deep(span) {
  margin-right: 6px;
}

.student-materials-toolbar {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 22px 24px;
  border-radius: 16px;
}

.student-materials-toolbar__main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.student-materials-search {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-height: 52px;
  padding: 0 16px;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: var(--color-bg-app);
}

.student-materials-search .material-symbols-outlined {
  color: var(--color-text-placeholder);
}

.student-materials-search :deep(.el-input__wrapper) {
  box-shadow: none;
  background: transparent;
}

.student-materials-toolbar__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.student-materials-toolbar__filters :deep(.el-select) {
  width: 180px;
}

.student-materials-toolbar__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.student-materials-toolbar__divider {
  width: 1px;
  height: 14px;
  background: var(--color-border-strong);
}

.student-materials-summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.materials-summary-card {
  display: flex;
  gap: 16px;
  padding: 22px;
  border-radius: 16px;
}

.materials-summary-card--primary {
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
  border: none;
}

.materials-summary-card--primary .materials-summary-card__label,
.materials-summary-card--primary .materials-summary-card__value,
.materials-summary-card--primary .materials-summary-card__desc {
  color: var(--color-text-inverse);
}

.materials-summary-card--focus {
  flex-direction: column;
}

.materials-summary-card__icon {
  display: grid;
  place-items: center;
  width: 50px;
  height: 50px;
  border-radius: 16px;
  background: rgba(15, 118, 110, 0.14);
  color: var(--color-brand-teacher);
  flex-shrink: 0;
}

.materials-summary-card--primary .materials-summary-card__icon {
  background: rgba(255, 255, 255, 0.18);
  color: var(--color-text-inverse);
}

.materials-summary-card__icon--teal {
  background: #ecfeff;
  color: var(--color-brand-teacher);
}

.materials-summary-card__label {
  color: var(--color-text-muted);
}

.materials-summary-card__value {
  margin-top: 8px;
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
}

.materials-summary-card__value--small {
  font-size: var(--font-size-2xl);
}

.materials-summary-card__desc {
  margin-top: 8px;
  font-size: var(--font-size-base);
}

.materials-summary-card__header-row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
}

.materials-summary-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--color-status-active-soft);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.materials-summary-card__desc--spaced {
  margin-top: 2px;
}

.student-materials-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.material-row-card {
  display: grid;
  grid-template-columns: 52px minmax(0, 1.5fr) minmax(220px, 0.55fr);
  gap: 18px;
  align-items: center;
  padding: 20px 22px;
  border-radius: 16px;
}

.material-row-card__main {
  min-width: 0;
}

.material-row-card__title-line {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
}
.material-row-card p {
  margin: 8px 0 0;
  font-size: var(--font-size-md);
}

.material-row-card__tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  white-space: nowrap;
}

.material-row-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 12px;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.material-row-card__meta span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.material-row-card__meta .material-symbols-outlined {
  font-size: var(--font-size-lg);
}

.material-row-card__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 18px;
  border-radius: 16px;
  background: var(--color-bg-app);
}

.material-row-card__action-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.material-row-card__action-text strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
}

.material-row-card__action-text small {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.material-row-card__actions :deep(.el-button) {
  min-height: 40px;
  padding-inline: 18px;
  border-radius: 999px;
  background: var(--color-brand-teacher);
  border-color: var(--color-brand-teacher);
  font-weight: 700;
}

.material-row-card__actions :deep(.el-button .material-symbols-outlined) {
  font-size: 18px;
  margin-right: 4px;
}

.update-card__icon--red,
.material-row-card__icon--red {
  background: var(--color-danger-soft);
  color: var(--color-danger-strong);
}

.update-card__icon--blue,
.material-row-card__icon--blue {
  background: var(--color-brand-student-soft);
  color: var(--color-brand-student-border);
}

.update-card__icon--indigo,
.material-row-card__icon--indigo {
  background: #eef2ff;
  color: #4f46e5;
}

.update-card__icon--amber,
.material-row-card__icon--amber {
  background: #fffbeb;
  color: #d97706;
}

.update-card__icon--slate,
.material-row-card__icon--slate {
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
}

.update-card__icon--teal,
.material-row-card__icon--teal {
  background: var(--color-status-active-soft);
  color: var(--color-brand-teacher);
}

@media (max-width: 1280px) {
  .student-materials-hero,
  .student-materials-updates__grid,
  .student-materials-summary-grid,
  .material-row-card {
    grid-template-columns: 1fr;
  }

  .student-materials-toolbar__main,
  .student-materials-toolbar__filters,
  .material-row-card__title-line,
  .material-row-card__actions,
   .student-materials-section-head,
   .update-card,
   .update-card__topline {
    flex-direction: column;
    align-items: stretch;
  }

  .update-card__button {
    width: 100%;
  }
}

@media (max-width: 768px) {
  .student-materials-hero,
  .student-materials-toolbar,
  .materials-summary-card,
  .material-row-card,
  .update-card {
    padding: 18px;
    border-radius: 16px;
  }

  .student-materials-hero__meta {
    flex-direction: column;
  }
}
</style>
