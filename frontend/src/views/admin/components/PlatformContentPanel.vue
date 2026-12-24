<template>
  <div class="page admin-platform-content" v-loading="platformContent.loading.value">
    <section class="workbench-header">
      <div class="workbench-header__top">
        <div class="workbench-header__main">
          <h1>平台内容管理</h1>
        </div>
      </div>
    </section>
    <section class="admin-platform-content__block">
      <div class="admin-platform-content__head">
        <h2 class="admin-platform-content__title">平台学科字典</h2>
        <div class="admin-platform-content__head-actions">
          <el-input
            :model-value="platformContent.subjectsList.filters.value.keyword ?? ''"
            class="admin-platform-content__input"
            placeholder="搜索编码或名称"
            clearable
            @change="onSubjectKeywordChange"
            @clear="onSubjectKeywordChange('')"
          />
          <el-input v-model="subjectForm.code" class="admin-platform-content__input" placeholder="编码" />
          <el-input v-model="subjectForm.name" class="admin-platform-content__input" placeholder="名称" />
          <el-button type="primary" @click="onAddSubject">新增学科</el-button>
        </div>
      </div>
      <AppTableCard>
        <el-table
        :data="platformContent.subjects.value"
        border
        stripe
        @sort-change="platformContent.subjectsList.onSortChange"
      >
        <el-table-column
          type="index"
          label="序号"
          width="48"
          align="left"
          fixed
          :index="indexWithPage(platformContent.subjectsList.page.value, platformContent.subjectsList.pageSize.value)"
        />
        <el-table-column label="学科" min-width="280" sortable="custom" prop="name" fixed>
          <template #default="{ row }">
            <div class="identity-cell">
              <strong class="app-table-title-cell" :title="row.name">{{ row.name }}</strong>
              <span>编码 {{ row.code }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="140">
          <template #default="{ row }">
            <AppStatusTag v-bind="resolveStatusOf('platformSubjectStatus', row.status)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.platformSubjects" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button v-if="row.status === 'ACTIVE'" link type="danger" @click="onToggleSubject(row)">停用</el-button>
              <el-button v-else link type="primary" @click="onToggleSubject(row)">启用</el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
      <AppListPagination
        :page="platformContent.subjectsList.page.value"
        :page-size="platformContent.subjectsList.pageSize.value"
        :total="platformContent.subjectsList.total.value"
        @update:page="value => { platformContent.subjectsList.page.value = value; void platformContent.subjectsList.load() }"
        @size-change="value => platformContent.subjectsList.onPageSizeChange(value)"
      />
      </AppTableCard>
    </section>

    <section class="admin-platform-content__block">
      <div class="admin-platform-content__head">
        <h2 class="admin-platform-content__title">平台教材目录</h2>
        <div class="admin-platform-content__head-actions">
          <el-select
            v-model="platformContent.textbookSubjectFilter.value"
            class="admin-platform-content__input"
            clearable
            placeholder="筛选平台学科"
            @change="onTextbookSubjectFilterChange"
          >
            <el-option
              v-for="subject in platformContent.subjects.value"
              :key="subject.id"
              :label="subject.name"
              :value="subject.id"
            />
          </el-select>
          <el-input
            :model-value="platformContent.textbooksList.filters.value.keyword ?? ''"
            class="admin-platform-content__input"
            placeholder="搜索编码或标题"
            clearable
            @change="onTextbookKeywordChange"
            @clear="onTextbookKeywordChange('')"
          />
          <el-select v-model="textbookForm.globalSubjectId" class="admin-platform-content__input">
            <el-option label="选择平台学科" :value="null" />
            <el-option
              v-for="subject in platformContent.subjects.value"
              :key="subject.id"
              :label="subject.name"
              :value="subject.id"
            />
          </el-select>
          <el-input v-model="textbookForm.code" class="admin-platform-content__input" placeholder="编码" />
          <el-input v-model="textbookForm.title" class="admin-platform-content__input" placeholder="标题" />
          <el-button type="primary" @click="onAddTextbook">新增教材</el-button>
        </div>
      </div>
      <AppTableCard>
        <el-table
        :data="platformContent.textbooks.value"
        border
        stripe
        @sort-change="platformContent.textbooksList.onSortChange"
      >
        <el-table-column
          type="index"
          label="序号"
          width="48"
          align="left"
          fixed
          :index="indexWithPage(platformContent.textbooksList.page.value, platformContent.textbooksList.pageSize.value)"
        />
        <el-table-column label="教材" min-width="280" sortable="custom" prop="title" fixed>
          <template #default="{ row }">
            <div class="identity-cell">
              <strong class="app-table-title-cell" :title="row.title">{{ row.title }}</strong>
              <span>编码 {{ row.code }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="小节数" min-width="160">
          <template #default="{ row }">{{ row.sectionCount }}</template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.platformTextbooks" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button link type="primary" @click="onPickTextbook(row.id)">小节</el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
      <AppListPagination
        :page="platformContent.textbooksList.page.value"
        :page-size="platformContent.textbooksList.pageSize.value"
        :total="platformContent.textbooksList.total.value"
        @update:page="value => { platformContent.textbooksList.page.value = value; void platformContent.textbooksList.load() }"
        @size-change="value => platformContent.textbooksList.onPageSizeChange(value)"
      />
      </AppTableCard>
    </section>

    <section class="admin-platform-content__block">
      <div class="admin-platform-content__head">
        <h2 class="admin-platform-content__title">平台课件</h2>
        <div class="admin-platform-content__head-actions">
          <el-input
            :model-value="platformContent.coursewaresList.filters.value.keyword ?? ''"
            class="admin-platform-content__input"
            placeholder="搜索标题或副标题"
            clearable
            @change="onCoursewareKeywordChange"
            @clear="onCoursewareKeywordChange('')"
          />
          <el-button type="primary" @click="generateVisible = true">AI 生成</el-button>
        </div>
      </div>
      <AppTableCard>
        <el-table
        :data="platformContent.coursewares.value"
        border
        stripe
        @sort-change="platformContent.coursewaresList.onSortChange"
      >
        <el-table-column
          type="index"
          label="序号"
          width="48"
          align="left"
          fixed
          :index="indexWithPage(platformContent.coursewaresList.page.value, platformContent.coursewaresList.pageSize.value)"
        />
        <el-table-column prop="title" label="标题" min-width="280" sortable="custom" fixed>
          <template #default="{ row }">
            <span class="app-table-title-cell" :title="row.title">{{ row.title }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="140">
          <template #default="{ row }">
            <AppStatusTag v-bind="resolveStatusOf('coursewareStatus', row.status)" />
          </template>
        </el-table-column>
        <el-table-column label="小节数" min-width="160">
          <template #default="{ row }">{{ row.sectionCount }}</template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.platformCourses" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button link type="primary" :disabled="row.status !== 'DRAFT'" @click="onEdit(row.id)">
                编辑
              </el-button>
              <el-button link type="primary" @click="onPreview(row.id)">预览</el-button>
              <el-button
                link
                type="primary"
                :disabled="row.status !== 'DRAFT'"
                @click="onPublish(row.id)"
              >
                发布
              </el-button>
              <el-dropdown trigger="click">
                <el-button link type="primary">更多</el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item class="is-danger" :disabled="row.status !== 'PUBLISHED'" @click="onUnpublish(row.id)">
                      下架
                    </el-dropdown-item>
                    <el-dropdown-item :disabled="row.status !== 'PUBLISHED'" @click="onOpenGrant(row.id)">
                      授权
                    </el-dropdown-item>
                    <el-dropdown-item class="is-danger" divided @click="onRemove(row.id)">删除</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
      <AppListPagination
        :page="platformContent.coursewaresList.page.value"
        :page-size="platformContent.coursewaresList.pageSize.value"
        :total="platformContent.coursewaresList.total.value"
        @update:page="value => { platformContent.coursewaresList.page.value = value; void platformContent.coursewaresList.load() }"
        @size-change="value => platformContent.coursewaresList.onPageSizeChange(value)"
      />
      </AppTableCard>
    </section>

    <AppDialog v-model="sectionVisible" size="md" title="教材小节" description="维护教材小节标题与次序。">
      <div class="admin-platform-content__head-actions">
        <el-input
          :model-value="platformContent.textbookSectionsList.filters.value.keyword ?? ''"
          class="admin-platform-content__input"
          placeholder="搜索小节"
          clearable
          @change="onSectionKeywordChange"
          @clear="onSectionKeywordChange('')"
        />
        <el-input v-model="sectionForm.heading" class="admin-platform-content__input" placeholder="小节标题" />
        <el-input-number v-model="sectionForm.sortOrder" :min="1" />
        <el-button type="primary" @click="onAddSection">新增小节</el-button>
      </div>
      <AppTableCard>
        <el-table
        :data="platformContent.textbookSections.value"
        border
        stripe
        @sort-change="platformContent.textbookSectionsList.onSortChange"
      >
        <el-table-column
          type="index"
          label="序号"
          width="48"
          align="left"
          :index="indexWithPage(platformContent.textbookSectionsList.page.value, platformContent.textbookSectionsList.pageSize.value)"
        />
        <el-table-column prop="title" label="小节" min-width="280" sortable="custom">
          <template #default="{ row }">
            <span class="app-table-title-cell" :title="row.heading">{{ row.heading }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="sortOrder" label="次序" min-width="160" sortable="custom" />
        <el-table-column label="叶子" min-width="160">
          <template #default="{ row }">{{ row.leaf ? '是' : '否' }}</template>
        </el-table-column>
      </el-table>
      <AppListPagination
        :page="platformContent.textbookSectionsList.page.value"
        :page-size="platformContent.textbookSectionsList.pageSize.value"
        :total="platformContent.textbookSectionsList.total.value"
        @update:page="value => { platformContent.textbookSectionsList.page.value = value; void platformContent.textbookSectionsList.load() }"
        @size-change="value => platformContent.textbookSectionsList.onPageSizeChange(value)"
      />
      </AppTableCard>
      <template #footer>
        <el-button @click="sectionVisible = false">取消</el-button>
      </template>
    </AppDialog>

    <AppDialog v-model="editVisible" size="lg" title="编辑课件">
      <el-form label-position="top">
        <el-form-item label="标题">
          <el-input v-model="editForm.title" />
        </el-form-item>
        <el-form-item label="副标题">
          <el-input v-model="editForm.subtitle" />
        </el-form-item>
        <el-form-item label="平台学科">
          <el-select v-model="editForm.globalSubjectId">
            <el-option
              v-for="subject in platformContent.subjects.value"
              :key="subject.id"
              :label="subject.name"
              :value="subject.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <div
        v-for="(section, index) in editForm.sections"
        :key="index"
        class="admin-platform-content__section"
      >
        <el-input v-model="section.heading" placeholder="小节标题" class="admin-platform-content__input" />
        <el-input v-model="section.contentJson" type="textarea" :rows="6" placeholder="结构化正文 JSON" />
      </div>
      <div class="admin-platform-content__head-actions">
        <el-select
          v-model="mountTextbookId"
          class="admin-platform-content__input"
          @change="onLoadMountCandidates"
        >
          <el-option label="选择教材以挂载小节" :value="null" />
          <el-option
            v-for="textbook in platformContent.textbooks.value"
            :key="textbook.id"
            :label="textbook.title"
            :value="textbook.id"
          />
        </el-select>
        <el-select v-model="mountSectionIds" multiple class="admin-platform-content__input">
          <el-option
            v-for="section in mountCandidates"
            :key="section.id"
            :label="section.heading"
            :value="section.id"
          />
        </el-select>
        <el-button @click="onApplyMounts">应用挂载</el-button>
      </div>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="onSave">保存</el-button>
      </template>
    </AppDialog>

    <AppDialog v-model="grantVisible" size="md" title="按学校授权" description="选择学校后授权，可随时取消授权。">
      <div class="admin-platform-content__head-actions">
        <el-input
          :model-value="platformContent.grantsList.filters.value.keyword ?? ''"
          class="admin-platform-content__input"
          placeholder="搜索学校 id"
          clearable
          @change="onGrantKeywordChange"
          @clear="onGrantKeywordChange('')"
        />
        <el-select v-model="grantSchoolIds" multiple class="admin-platform-content__input">
          <el-option
            v-for="school in platformContent.schools.value"
            :key="school.id"
            :label="school.name"
            :value="school.id"
          />
        </el-select>
        <el-button type="primary" @click="onGrant">授权</el-button>
      </div>
      <AppTableCard>
        <el-table
        :data="platformContent.grants.value"
        border
        stripe
        class="admin-platform-content__grants"
        @sort-change="platformContent.grantsList.onSortChange"
      >
        <el-table-column
          type="index"
          label="序号"
          width="48"
          align="left"
          fixed
          :index="indexWithPage(platformContent.grantsList.page.value, platformContent.grantsList.pageSize.value)"
        />
        <el-table-column label="授权学校" min-width="280" sortable="custom" prop="schoolId" fixed>
          <template #default="{ row }">
            <div class="identity-cell">
              <strong class="app-table-title-cell" :title="row.schoolId">{{ row.schoolId }}</strong>
              <span>记录 {{ row.id }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.platformCredits" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button link type="danger" @click="onRevoke(row.schoolId)">取消授权</el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
      <AppListPagination
        :page="platformContent.grantsList.page.value"
        :page-size="platformContent.grantsList.pageSize.value"
        :total="platformContent.grantsList.total.value"
        @update:page="value => { platformContent.grantsList.page.value = value; void platformContent.grantsList.load() }"
        @size-change="value => platformContent.grantsList.onPageSizeChange(value)"
      />
      </AppTableCard>
      <template #footer>
        <el-button @click="grantVisible = false">取消</el-button>
      </template>
    </AppDialog>

    <AppDialog v-model="generateVisible" size="md" title="AI 生成课件">
      <el-form label-position="top">
        <el-form-item label="标题">
          <el-input v-model="platformContent.generateForm.value.title" />
        </el-form-item>
        <el-form-item label="副标题">
          <el-input v-model="platformContent.generateForm.value.subtitle" />
        </el-form-item>
        <el-form-item label="平台学科">
          <el-select v-model="platformContent.generateForm.value.globalSubjectId">
            <el-option
              v-for="subject in platformContent.subjects.value"
              :key="subject.id"
              :label="subject.name"
              :value="subject.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="教材">
          <el-select v-model="generateTextbookId" @change="onLoadGenerateSections">
            <el-option label="选择教材" :value="null" />
            <el-option
              v-for="textbook in platformContent.textbooks.value"
              :key="textbook.id"
              :label="textbook.title"
              :value="textbook.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="教材小节">
          <el-select v-model="platformContent.generateForm.value.textbookSectionId">
            <el-option
              v-for="section in generateSections"
              :key="section.id"
              :label="section.heading"
              :value="section.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="generateVisible = false">取消</el-button>
        <el-button type="primary" @click="onGenerate">生成</el-button>
      </template>
    </AppDialog>

    <AppDialog v-model="previewVisible" size="lg" title="课件预览">
      <div v-for="section in platformContent.current.value?.sections ?? []" :key="section.id">
        <h4 class="admin-platform-content__section-title">{{ section.heading }}</h4>
        <ContentPreview :content-json="section.contentJson" :read-asset="platformContent.readAsset" />
      </div>
      <template #footer>
        <el-button @click="previewVisible = false">取消</el-button>
      </template>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { inject, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import { resolveStatusOf } from '@/components/ui/statusPresentation';
import ContentPreview from '@/components/content-preview/ContentPreview.vue';
import { platformContentKey } from '@/composables/usePlatformContent';
import type { MountPayload, PlatformSubjectItem, SectionPayload, TextbookSectionItem } from '@/types/platformContent';
import { indexWithPage } from '@/utils/tableIndex';

const platformContent = inject(platformContentKey)!;

const subjectForm = reactive({ code: '', name: '' });
const textbookForm = reactive({ globalSubjectId: null as number | null, code: '', title: '' });
const sectionForm = reactive({ heading: '', sortOrder: 1 });
const editForm = reactive({
  title: '',
  subtitle: '',
  globalSubjectId: null as number | null,
  sections: [] as SectionPayload[],
});
const mountTextbookId = ref<number | null>(null);
const mountSectionIds = ref<number[]>([]);
const mountCandidates = ref<TextbookSectionItem[]>([]);
const editMounts = ref<MountPayload[]>([]);
const grantSchoolIds = ref<number[]>([]);
const generateTextbookId = ref<number | null>(null);
const generateSections = ref<TextbookSectionItem[]>([]);
const editCoursewareId = ref<number | null>(null);

const sectionVisible = ref(false);
const editVisible = ref(false);
const grantVisible = ref(false);
const generateVisible = ref(false);
const previewVisible = ref(false);

const keywordOf = (value: unknown) => String(value ?? '').trim() || undefined;

const onSubjectKeywordChange = (value: unknown) => {
  platformContent.subjectsList.setFilter('keyword', keywordOf(value));
  void platformContent.subjectsList.onFilterChange();
};

const onTextbookSubjectFilterChange = () => {
  void platformContent.textbooksList.onFilterChange();
};

const onTextbookKeywordChange = (value: unknown) => {
  platformContent.textbooksList.setFilter('keyword', keywordOf(value));
  void platformContent.textbooksList.onFilterChange();
};

const onCoursewareKeywordChange = (value: unknown) => {
  platformContent.coursewaresList.setFilter('keyword', keywordOf(value));
  void platformContent.coursewaresList.onFilterChange();
};

const onSectionKeywordChange = (value: unknown) => {
  platformContent.textbookSectionsList.setFilter('keyword', keywordOf(value));
  void platformContent.textbookSectionsList.onFilterChange();
};

const onGrantKeywordChange = (value: unknown) => {
  platformContent.grantsList.setFilter('keyword', keywordOf(value));
  void platformContent.grantsList.onFilterChange();
};

const onAddSubject = async () => {
  await platformContent.addSubject(subjectForm.code, subjectForm.name);
  subjectForm.code = '';
  subjectForm.name = '';
  ElMessage.success('平台学科已新增');
};

const onToggleSubject = async (subject: PlatformSubjectItem) => {
  await platformContent.toggleSubjectStatus(subject);
};

const onAddTextbook = async () => {
  if (!textbookForm.globalSubjectId) {
    ElMessage.warning('请选择平台学科');
    return;
  }
  await platformContent.addTextbook(textbookForm.globalSubjectId, textbookForm.code, textbookForm.title);
  textbookForm.code = '';
  textbookForm.title = '';
  ElMessage.success('平台教材已新增');
};

const onPickTextbook = async (textbookId: number) => {
  await platformContent.loadTextbookSections(textbookId);
  sectionVisible.value = true;
};

const onAddSection = async () => {
  if (!platformContent.sectionTextbookId.value) {
    return;
  }
  await platformContent.addTextbookSection(
    platformContent.sectionTextbookId.value,
    sectionForm.heading,
    sectionForm.sortOrder,
    null,
  );
  sectionForm.heading = '';
  sectionForm.sortOrder += 1;
};

const onEdit = async (coursewareId: number) => {
  await platformContent.loadCurrent(coursewareId);
  const detail = platformContent.current.value;
  if (!detail) {
    return;
  }
  editCoursewareId.value = coursewareId;
  editForm.title = detail.courseware.title;
  editForm.subtitle = detail.courseware.subtitle ?? '';
  editForm.globalSubjectId = detail.courseware.globalSubjectId;
  editForm.sections = platformContent.sectionsPayload(detail);
  editMounts.value = [...detail.mounts];
  editVisible.value = true;
};

const onLoadMountCandidates = async (textbookId: number | null) => {
  if (!textbookId) {
    mountCandidates.value = [];
    return;
  }
  await platformContent.loadTextbookSections(textbookId);
  mountCandidates.value = platformContent.textbookSections.value;
};

const onApplyMounts = () => {
  editMounts.value = mountSectionIds.value.map((sectionId) => ({
    mountType: 'TEXTBOOK_SECTION',
    mountTargetId: sectionId,
  }));
};

const onSave = async () => {
  if (!editCoursewareId.value || !editForm.globalSubjectId) {
    ElMessage.warning('请选择平台学科');
    return;
  }
  await platformContent.saveCourseware(editCoursewareId.value, {
    title: editForm.title,
    subtitle: editForm.subtitle,
    globalSubjectId: editForm.globalSubjectId,
    sections: editForm.sections,
    mounts: editMounts.value,
  });
  editVisible.value = false;
  ElMessage.success('课件已保存');
};

const onPreview = async (coursewareId: number) => {
  await platformContent.loadCurrent(coursewareId);
  previewVisible.value = true;
};

const onPublish = async (coursewareId: number) => {
  await platformContent.publish(coursewareId);
  ElMessage.success('课件已发布');
};

const onUnpublish = async (coursewareId: number) => {
  await platformContent.unpublish(coursewareId);
  ElMessage.success('课件已下架');
};

const onRemove = async (coursewareId: number) => {
  await ElMessageBox.confirm('已被布置的课件只能下架，确认删除？', '删除课件', {
    type: 'warning',
  });
  await platformContent.remove(coursewareId);
  ElMessage.success('课件已删除');
};

const onOpenGrant = async (coursewareId: number) => {
  await platformContent.loadGrants(coursewareId);
  grantVisible.value = true;
};

const onGrant = async () => {
  if (!platformContent.grantCoursewareId.value || grantSchoolIds.value.length === 0) {
    ElMessage.warning('请选择学校');
    return;
  }
  await platformContent.grant(platformContent.grantCoursewareId.value, grantSchoolIds.value);
  grantSchoolIds.value = [];
  ElMessage.success('授权已保存');
};

const onRevoke = async (schoolId: number) => {
  if (!platformContent.grantCoursewareId.value) {
    return;
  }
  await platformContent.revoke(platformContent.grantCoursewareId.value, schoolId);
};

const onLoadGenerateSections = async (textbookId: number | null) => {
  if (!textbookId) {
    generateSections.value = [];
    return;
  }
  await platformContent.loadTextbookSections(textbookId);
  generateSections.value = platformContent.textbookSections.value;
};

const onGenerate = async () => {
  const detail = await platformContent.runGenerate();
  if (!detail) {
    return;
  }
  generateVisible.value = false;
  previewVisible.value = true;
  ElMessage.success('课件草稿已生成');
};
</script>

<style scoped>
.admin-platform-content__block {
  margin-bottom: var(--space-6);
}

.admin-platform-content__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
}

.admin-platform-content__head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;
}

.admin-platform-content__title {
  margin: 0;
  font-size: var(--font-size-lg);
}

.admin-platform-content__input {
  width: calc(var(--space-6) * 8 + var(--space-2));
}

.admin-platform-content__section {
  margin-bottom: var(--space-3);
}

.admin-platform-content__section-title {
  margin: var(--space-3) 0 var(--space-1);
}

.admin-platform-content__grants {
  margin-top: var(--space-3);
}

:deep(.el-dropdown-menu__item.is-danger) {
  color: var(--color-danger);
}

@media (max-width: 900px) {
  .admin-platform-content__head {
    flex-wrap: wrap;
  }
}

@media (max-width: 640px) {
  .admin-platform-content__head-actions {
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: var(--space-1);
  }

  .admin-platform-content__head-actions :deep(.el-button) {
    white-space: nowrap;
  }
}
</style>
