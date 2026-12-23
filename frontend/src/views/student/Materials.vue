<template>
  <div class="student-materials-page workbench-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header student-materials-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>课程资料</h1>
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

      <AppToolbarCard>
        <div class="toolbar-row">
          <div class="toolbar-search app-search-field">
            <span class="material-symbols-outlined">search</span>
            <el-input :model-value="filterText('keyword')" placeholder="按资料名称、类别或说明筛选" clearable @input="onKeywordInput" />
          </div>
          <el-select class="app-filter-field" :model-value="filterText('category')" placeholder="全部类别" clearable @change="onCategoryChange">
            <el-option label="全部类别" value="" />
            <el-option v-for="category in categoryOptions" :key="category" :label="category" :value="category" />
          </el-select>
          <el-select class="app-filter-field" :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
            <el-option label="编号" value="id" />
            <el-option label="标题" value="title" />
            <el-option label="创建时间" value="createdAt" />
          </el-select>
          <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
        </div>
      </AppToolbarCard>
    </div>

    <section class="student-materials-updates">
      <span class="student-materials-updates__label">最近更新</span>
      <strong>{{ highlightedRows.length }} 份</strong>
      <span class="student-materials-updates__latest">{{ highlightedRows[0]?.title ?? '暂无资料' }}</span>
    </section>

    <section class="student-materials-list" v-loading="loading">
      <!-- D7 / U6：加载失败态与空态、只读态并列可验证；保留 v-loading 与表格空态 -->
      <AppErrorState v-if="loadError" description="加载失败，请稍后重试" @retry="fetchData" />
      <AppTableCard v-else>
        <template #header><h2>资料清单</h2></template>
        <el-table :data="p.rows.value" :empty-text="emptyDescription('noData', '匹配资料')">
          <el-table-column type="index" label="序号" width="48" align="left" fixed :index="indexWithPage(p.page.value, p.pageSize.value)" />
          <el-table-column label="类型" width="72" align="center">
            <template #default="{ row }">
              <span :class="['material-row-card__icon', `material-row-card__icon--${fileTone(row)}`]">
                <span class="material-symbols-outlined">{{ fileIcon(row) }}</span>
              </span>
            </template>
          </el-table-column>
          <el-table-column label="资料名称" min-width="280" fixed>
            <template #default="{ row }">
              <div class="app-table-title-cell" :title="row.title">{{ row.title }}</div>
              <p class="material-row-card__desc">
                {{ row.description || '当前资料未提供额外说明，请结合文件名与类别判断后下载。' }}
              </p>
              <div class="material-row-card__meta">
                <span><span class="material-symbols-outlined">school</span>{{ row.category || '未分类资料' }}</span>
                <span><span class="material-symbols-outlined">description</span>{{ row.fileName }}</span>
                <span><span class="material-symbols-outlined">visibility</span>{{ visibilityLabel(row.visibility) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="类别" min-width="140">
            <template #default="{ row }">{{ row.category || '未分类资料' }}</template>
          </el-table-column>
          <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.studentMaterials" align="left" fixed="right">
            <template #default="{ row }">
              <AppActionCell>
                <el-button link type="primary" @click="download(row.id, row.fileName)">下载资料</el-button>
              </AppActionCell>
            </template>
          </el-table-column>
        </el-table>
        <AppListPagination
          :page="p.page.value"
          :page-size="p.pageSize.value"
          :total="p.total.value"
          @update:page="value => { p.page.value = value; void p.load() }"
          @size-change="value => p.onPageSizeChange(value)"
        />
      </AppTableCard>
    </section>
  </div>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { computed, onMounted, ref } from 'vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppErrorState from '@/components/ui/AppErrorState.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { ElMessage } from 'element-plus';
import { downloadMaterial, listMaterials } from '@/api/materials';
import type { MaterialItem, MaterialVisibility } from '@/types/material';
import { usePagedList } from '@/composables/usePagedList';
import { indexWithPage } from '@/utils/tableIndex';

const loading = ref(false);
const loadError = ref(false);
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
  loadError.value = false;
  try {
    await p.load();
  } catch {
    loadError.value = true;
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
  gap: var(--space-4);
}

.student-materials-hero,
.materials-summary-card {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  box-shadow: var(--shadow-md);
}

.student-materials-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(var(--size-260), 0.55fr);
  gap: var(--space-5xl);
  padding: var(--space-9xl) var(--space-7);
  border-radius: var(--radius-xl);
  background: radial-gradient(circle at top right, rgba(45, 212, 191, 0.18), transparent 28%),
    linear-gradient(135deg, rgba(255, 255, 255, 0.96), rgba(240, 253, 250, 0.96));
}

.student-materials-hero__eyebrow,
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
.material-row-card h3 {
  margin: 0;
  font-family: 'DM Sans', sans-serif;
  color: var(--color-text-primary);
}

.student-materials-hero p,
.student-materials-hero__panel p,
.material-row-card p,
.materials-summary-card__desc {
  color: var(--color-text-muted);
  line-height: var(--line-height-body);
}

.student-materials-hero p {
  margin: var(--space-3) 0 0;
  max-width: var(--size-760);
  font-size: var(--font-size-lg);
}

.student-materials-hero__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4xl);
  margin-top: var(--space-6xl);
}

.student-materials-hero__meta-item {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4xl) var(--space-4);
  border-radius: var(--radius-xl);
  background: rgba(15, 118, 110, 0.08);
  color: var(--color-brand-teacher);
}

.student-materials-hero__meta-item--soft {
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(204, 251, 241, 0.95);
}

/* D8 图标例外：Material Symbols 24px 不在字号阶梯内，designTokens.spec.ts ICON_BLOCK_SELECTORS 点名豁免 */
.student-materials-hero__meta-item .material-symbols-outlined {
  font-size: 24px;
}

.student-materials-hero__meta-item strong {
  display: block;
  font-size: var(--font-size-2xl);
}

.student-materials-hero__meta-item small {
  color: var(--color-slate-600);
}

.student-materials-hero__panel {
  display: flex;
  gap: var(--space-4xl);
  align-items: flex-start;
  padding: var(--space-5);
  border-radius: var(--radius-xl);
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-teal-800));
  color: var(--color-text-inverse);
}

.student-materials-hero__panel strong,
.student-materials-hero__panel p {
  color: var(--color-text-inverse);
}

.student-materials-hero__panel-icon {
  display: grid;
  place-items: center;
  width: var(--size-48);
  height: var(--size-48);
  flex-shrink: 0;
  border-radius: var(--radius-xl);
  background: rgba(255, 255, 255, 0.16);
}

.student-materials-updates {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}
.student-materials-updates__label {
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
}
.student-materials-updates__latest {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
}

.material-row-card__icon {
  display: grid;
  place-items: center;
  width: var(--size-50);
  height: var(--size-50);
  border-radius: var(--radius-xl);
  flex-shrink: 0;
}

.material-row-card__icon .material-symbols-outlined {
  font-size: var(--font-size-3xl);
}

.student-materials-summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4);
}

.materials-summary-card {
  display: flex;
  gap: var(--space-4);
  padding: var(--space-6xl);
  border-radius: var(--radius-xl);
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
  width: var(--size-50);
  height: var(--size-50);
  border-radius: var(--radius-xl);
  background: rgba(15, 118, 110, 0.14);
  color: var(--color-brand-teacher);
  flex-shrink: 0;
}

.materials-summary-card--primary .materials-summary-card__icon {
  background: rgba(255, 255, 255, 0.18);
  color: var(--color-text-inverse);
}

.materials-summary-card__icon--teal {
  background: var(--color-teal-50);
  color: var(--color-brand-teacher);
}

.materials-summary-card__label {
  color: var(--color-text-primary);
}

.materials-summary-card__value {
  margin-top: var(--space-2);
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
}

.materials-summary-card__value--small {
  font-size: var(--font-size-2xl);
}

.materials-summary-card__desc {
  margin-top: var(--space-2);
  font-size: var(--font-size-base);
}

.materials-summary-card__header-row {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: flex-start;
}

.materials-summary-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-md) var(--space-3);
  border-radius: var(--radius-pill);
  background: var(--color-status-active-soft);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.materials-summary-card__desc--spaced {
  margin-top: var(--space-2xs);
}


.material-row-card__main {
  min-width: 0;
}

.material-row-card__desc {
  margin: var(--space-md) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-md);
  line-height: var(--line-height-body);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.material-row-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  margin-top: var(--space-3);
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
}

.material-row-card__meta span {
  display: inline-flex;
  align-items: center;
  gap: var(--space-md);
}

.material-row-card__meta .material-symbols-outlined {
  font-size: var(--font-size-lg);
}

.material-row-card__actions {
  display: flex;
  align-items: center;
  padding: var(--space-4) var(--space-5xl);
  border-radius: var(--radius-xl);
  background: var(--color-bg-app);
}

.material-row-card__actions :deep(.el-button) {
  min-height: var(--control-height-list);
  padding-inline: var(--space-5xl);
  border-radius: var(--radius-pill);
  background: var(--color-brand-teacher);
  border-color: var(--color-brand-teacher);
  font-weight: 700;
}

.material-row-card__actions :deep(.el-button .material-symbols-outlined) {
  font-size: var(--font-size-base);
  margin-right: var(--space-1);
}

.material-row-card__icon--red {
  background: var(--color-danger-soft);
  color: var(--color-danger-strong);
}

.material-row-card__icon--blue {
  background: var(--color-brand-student-soft);
  color: var(--color-brand-student-border);
}

.material-row-card__icon--indigo {
  background: var(--color-indigo-50);
  color: var(--color-indigo-600);
}

.material-row-card__icon--amber {
  background: var(--color-amber-50);
  color: var(--color-amber-600);
}

.material-row-card__icon--slate {
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
}

.material-row-card__icon--teal {
  background: var(--color-status-active-soft);
  color: var(--color-brand-teacher);
}

@media (max-width: 1280px) {
  .student-materials-hero,
  .student-materials-summary-grid {
    grid-template-columns: 1fr;
  }


  .material-row-card__title-line,
  .material-row-card__actions {
    flex-direction: column;
    align-items: stretch;
  }

}

@media (max-width: 768px) {
  .student-materials-hero,
  .materials-summary-card {
    padding: var(--space-5xl);
    border-radius: var(--radius-xl);
  }

  .student-materials-hero__meta {
    flex-direction: column;
  }
}
</style>
