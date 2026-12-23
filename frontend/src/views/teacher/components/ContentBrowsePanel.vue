<template>
  <div class="page teacher-content">
    <section class="filter-toolbar">
      <el-select v-model="teacherContent.filterType.value" class="filter-toolbar__item app-filter-field" @change="onSearch">
        <el-option label="全部" value="ALL" />
        <el-option label="未挂载" value="UNMOUNTED" />
        <el-option label="按教材" value="TEXTBOOK" />
        <el-option label="按教材小节" value="TEXTBOOK_SECTION" />
        <el-option label="按课件小节" value="COURSEWARE_SECTION" />
      </el-select>
      <el-select
        v-if="teacherContent.filterType.value === 'TEXTBOOK'"
        v-model="teacherContent.textbookId.value"
        class="filter-toolbar__item app-filter-field"
        @change="onSearch"
      >
        <el-option label="请选择教材" :value="null" />
        <el-option
          v-for="textbook in teacherContent.textbooks.value"
          :key="textbook.id"
          :label="textbook.title"
          :value="textbook.id"
        />
      </el-select>
      <el-select
        v-if="teacherContent.filterType.value === 'TEXTBOOK_SECTION'"
        v-model="selectedTextbookId"
        class="filter-toolbar__item app-filter-field"
        @change="onTextbookChange"
      >
        <el-option label="请选择教材" :value="null" />
        <el-option
          v-for="textbook in teacherContent.textbooks.value"
          :key="textbook.id"
          :label="textbook.title"
          :value="textbook.id"
        />
      </el-select>
      <el-select
        v-if="teacherContent.filterType.value === 'TEXTBOOK_SECTION'"
        v-model="teacherContent.sectionId.value"
        class="filter-toolbar__item app-filter-field"
        @change="onSearch"
      >
        <el-option label="请选择教材小节" :value="null" />
        <el-option
          v-for="section in teacherContent.textbookSections.value"
          :key="section.id"
          :label="section.heading"
          :value="section.id"
        />
      </el-select>
      <el-select
        v-if="teacherContent.filterType.value === 'COURSEWARE_SECTION'"
        v-model="selectedCoursewareId"
        class="filter-toolbar__item app-filter-field"
        @change="onCoursewareChange"
      >
        <el-option label="请选择课件" :value="null" />
        <el-option
          v-for="item in teacherContent.coursewares.value"
          :key="item.id"
          :label="item.title"
          :value="item.id"
        />
      </el-select>
      <el-select
        v-if="teacherContent.filterType.value === 'COURSEWARE_SECTION'"
        v-model="teacherContent.coursewareSectionId.value"
        class="filter-toolbar__item app-filter-field"
        @change="onSearch"
      >
        <el-option label="请选择课件小节" :value="null" />
        <el-option
          v-for="section in teacherContent.sections.value"
          :key="section.id"
          :label="section.heading"
          :value="section.id"
        />
      </el-select>
      <el-select v-model="teacherContent.subjectId.value" class="filter-toolbar__item app-filter-field" @change="onSearch">
        <el-option label="全部学科" :value="null" />
        <el-option
          v-for="subject in teacherContent.subjects.value"
          :key="subject.id"
          :label="subject.name"
          :value="subject.id"
        />
      </el-select>
      <el-button @click="onOpenAssignments">布置记录</el-button>
    </section>

    <section class="teacher-content__list app-list-table" v-loading="teacherContent.loading.value">
      <AppEmptyState v-if="p.rows.value.length === 0" :description="emptyDescription('noData', '可浏览的课件')" />
      <template v-if="p.rows.value.length">
        <div class="app-list-head" role="row">
          <span class="app-list-index" role="columnheader">序号</span>
          <span role="columnheader">课件</span>
          <span role="columnheader">操作</span>
        </div>
        <el-card
          v-for="(item, index) in p.rows.value"
          :key="item.id"
          class="teacher-content__card app-list-row"
          shadow="never"
        >
          <span class="app-list-index">{{ indexWithPage(p.page.value, p.pageSize.value)(index) }}</span>
          <span class="teacher-content__main">
            <span class="teacher-content__card-head">
              <span class="teacher-content__title">{{ item.title }}</span>
              <el-tag size="small" type="info">{{ item.sectionCount }} 小节</el-tag>
            </span>
            <span class="teacher-content__subtitle">{{ item.subtitle }}</span>
          </span>
          <span class="teacher-content__actions app-action-cell">
            <el-button link type="primary" @click="onOpen(item.id)">查看小节</el-button>
            <el-button
              link
              type="primary"
              v-if="item.status === COURSEWARE_STATUS.PUBLISHED"
              @click="onAssign(item.id)"
            >布置</el-button>
          </span>
        </el-card>
      </template>
      <AppListPagination
        :page="p.page.value"
        :page-size="p.pageSize.value"
        :total="p.total.value"
        @update:page="value => { p.page.value = value; void p.load() }"
        @size-change="value => p.onPageSizeChange(value)"
      />
    </section>

    <AppDialog v-model="previewVisible" size="md" title="课件小节">
      <el-alert
        v-if="teacherContent.visibility.value && !teacherContent.visibility.value.visible"
        title="该课件当前不可见，请联系平台管理员授权"
        type="warning"
        :closable="false"
      />
      <div v-for="section in teacherContent.sections.value" :key="section.id" class="teacher-content__section">
        <h4 class="teacher-content__section-title">{{ section.heading }}</h4>
        <ContentPreview :content-json="section.contentJson" :read-asset="readAssetFor" />
      </div>
      <template #footer>
        <el-button @click="previewVisible = false">取消</el-button>
      </template>
    </AppDialog>

    <el-drawer v-model="assignmentDrawerVisible" title="按班查看布置记录" size="620px">
      <el-select
        v-model="assignmentClassId"
        placeholder="请选择班级"
        class="teacher-content__class-select"
        @change="onAssignmentClassChange"
      >
        <el-option
          v-for="item in assignmentClasses"
          :key="item.id"
          :label="`${item.name}（${item.code}）`"
          :value="item.id"
        />
      </el-select>
      <el-table :data="teacherContent.assignments.value" :empty-text="emptyDescription('noData', '班级布置记录')">
        <el-table-column type="index" label="序号" width="48" align="left" :index="plainIndex" />
        <el-table-column prop="coursewareTitle" label="课件" min-width="280">
          <template #default="scope">
            <span class="app-table-title-cell" :title="scope.row.coursewareTitle">{{ scope.row.coursewareTitle }}</span>
          </template>
        </el-table-column>
        <el-table-column label="布置目标" min-width="160">
          <template #default="scope">
            <span>{{ scope.row.targetType }}<template v-if="scope.row.targetId"> #{{ scope.row.targetId }}</template></span>
          </template>
        </el-table-column>
        <el-table-column prop="displayOrder" label="顺序" width="80" />
        <el-table-column prop="startAt" label="开始时间" min-width="160" />
        <el-table-column prop="endAt" label="结束时间" min-width="160" />
      </el-table>
    </el-drawer>

    <CoursewareAssignmentDialog
      :courseware-id="assignmentCoursewareId"
      :visible="assignmentDialogVisible"
      @close="assignmentDialogVisible = false"
      @created="onAssignmentCreated"
    />
  </div>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { inject, onMounted, ref } from 'vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { usePagedList } from '@/composables/usePagedList';
import { indexWithPage, plainIndex } from '@/utils/tableIndex';
import { ElMessage } from 'element-plus';
import { listClasses } from '@/api/classes';
import { getTeacherCoursewareVisibility } from '@/api/teacherContent';
import ContentPreview from '@/components/content-preview/ContentPreview.vue';
import { teacherContentKey } from '@/composables/useTeacherContent';
import { COURSEWARE_STATUS } from '@/types/enums';
import type { TeachingClass } from '@/types/class';
import type { ContentBrowseItem } from '@/types/teacherContent';
import CoursewareAssignmentDialog from './CoursewareAssignmentDialog.vue';

const teacherContent = inject(teacherContentKey)!;
const previewVisible = ref(false);
const selectedTextbookId = ref<number | null>(null);
const selectedCoursewareId = ref<number | null>(null);
const assignmentDialogVisible = ref(false);
const assignmentCoursewareId = ref(0);
const assignmentDrawerVisible = ref(false);
const assignmentClasses = ref<TeachingClass[]>([]);
const assignmentClassId = ref<number | null>(null);
const p = usePagedList<ContentBrowseItem>({
  fetch: query => teacherContent.loadCoursewares(query),
  defaultSortBy: 'title',
  defaultSortDir: 'asc',
});

const onTextbookChange = async (textbookId: number | null) => {
  teacherContent.sectionId.value = null;
  await teacherContent.loadTextbookSections(textbookId);
  await onSearch();
};

const onCoursewareChange = async (coursewareId: number | null) => {
  teacherContent.coursewareSectionId.value = null;
  if (coursewareId) {
    await teacherContent.loadSections(coursewareId);
  }
  await onSearch();
};

const readAssetFor = async (path: string): Promise<string> => {
  const assets = teacherContent.sections.value.flatMap((item) => item.assets ?? []);
  return teacherContent.readAsset(path, assets);
};

const onSearch = async () => {
  await p.onFilterChange();
};

onMounted(() => {
  void p.load();
});

const onOpen = async (coursewareId: number) => {
  await teacherContent.loadSections(coursewareId);
  previewVisible.value = true;
  if (teacherContent.visibility.value && !teacherContent.visibility.value.visible) {
    ElMessage.warning('该课件当前不可见，请联系平台管理员授权');
  }
};

const onAssign = async (coursewareId: number) => {
  const visibility = await getTeacherCoursewareVisibility(coursewareId);
  if (!visibility.visible) {
    ElMessage.warning('该课件当前不可见，请联系平台管理员授权');
    return;
  }
  assignmentCoursewareId.value = coursewareId;
  assignmentDialogVisible.value = true;
};

const onOpenAssignments = async () => {
  assignmentClasses.value = (await listClasses()).list;
  assignmentDrawerVisible.value = true;
};

const onAssignmentClassChange = async (classId: number | null) => {
  if (!classId) {
    return;
  }
  await teacherContent.loadAssignments(classId);
};

const onAssignmentCreated = async () => {
  ElMessage.success('布置成功');
  if (assignmentClassId.value) {
    await teacherContent.loadAssignments(assignmentClassId.value);
  }
};
</script>

<style scoped>
.filter-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.teacher-content__list {
  --app-list-columns: var(--list-columns-content);
}

.teacher-content__card {
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.teacher-content__main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.teacher-content__card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.teacher-content__title {
  font-weight: 600;
}

.teacher-content__subtitle {
  margin: var(--space-1) 0 0;
  color: var(--color-text-muted);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  overflow: hidden;
}

.teacher-content__actions {
  display: flex;
  gap: var(--space-2);
}

.teacher-content__section {
  margin-bottom: var(--space-5xl);
}

.teacher-content__section-title {
  margin: 0 0 var(--space-2);
}

.teacher-content__class-select {
  width: var(--size-260);
  margin-bottom: var(--space-4);
}
</style>
