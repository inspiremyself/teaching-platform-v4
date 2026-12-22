<template>
  <div class="page admin-classes workbench-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>班级管理</h1>
            <p>维护班级信息，并为每班指派班主任与学科教师。</p>
          </div>
          <div class="workbench-header__actions">
            <el-button type="primary" @click="openCreateDialog">
              <span class="material-symbols-outlined app-icon--sm app-icon--leading">add</span>
              新建班级
            </el-button>
          </div>
        </div>

        <div class="workbench-meta">
          <span class="workbench-meta__item"><strong>{{ total }}</strong> 班级总数</span>
        </div>
      </section>

      <AppToolbarCard>
        <div class="toolbar-row">
          <el-input
            v-model="searchQuery"
            placeholder="搜索班级名称或代码"
            clearable
            class="app-search-field"
            @change="onFilterChange"
            @clear="onFilterChange"
          />
          <el-select v-model="statusFilter" clearable placeholder="全部状态" class="app-filter-field" @change="onFilterChange">
            <el-option label="启用中" value="ACTIVE" />
            <el-option label="已归档" value="ARCHIVED" />
          </el-select>
        </div>
      </AppToolbarCard>
    </div>

    <AppTableCard>
      <el-table :data="rows" v-loading="loading" :empty-text="emptyDescription('noData', '班级数据')" @sort-change="onSortChange">
        <el-table-column type="index" label="序号" width="48" align="left" fixed :index="indexWithPage(page, pageSize)" />
        <el-table-column prop="name" label="班级" min-width="280" sortable="custom" fixed>
          <template #default="{ row }">
            <div class="identity-cell">
              <strong class="app-table-title-cell" :title="row.name">{{ row.name }}</strong>
              <span>代码 {{ row.code }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="教师" min-width="280">
          <template #default="{ row }">
            <div class="teacher-tags">
              <span v-for="(t, idx) in row.teachers" :key="idx" class="teacher-tag">
                <span class="app-table-title-cell" :title="t.teacherName">{{ t.teacherName }}</span>
                <em>{{ t.role === 'HEAD' ? '班主任' : t.subjectName || '学科' }}</em>
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="studentCount" label="学生" min-width="160" />
        <el-table-column label="状态" min-width="140">
          <template #default="{ row }">
            <AppStatusTag v-bind="resolveStatusOf('orgClassStatus', row.status)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.adminClasses" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button link type="primary" @click="openEditDialog(row)">编辑</el-button>
              <el-button v-if="row.status === 'ACTIVE'" link type="danger" @click="toggleStatus(row)">归档</el-button>
              <el-button v-else link type="primary" @click="toggleStatus(row)">恢复</el-button>
              <el-button link type="danger" @click="remove(row.id)">删除</el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>

      <AppListPagination
        :page="page"
        :page-size="pageSize"
        :total="total"
        @update:page="onPageChange"
        @size-change="onPageSizeChange"
      />
    </AppTableCard>

    <AppDialog v-model="dialogVisible" size="md" :title="editingId ? '编辑班级' : '新建班级'" destroy-on-close>
      <el-form label-position="top">
        <div class="form-grid">
          <el-form-item label="班级名称">
            <el-input v-model="form.name" maxlength="128" placeholder="例如：软件工程 2026 级 1 班" />
          </el-form-item>
          <el-form-item v-if="!editingId" label="班级代码">
            <el-input v-model="form.code" maxlength="64" placeholder="例如：SE2026-1" />
          </el-form-item>
          <el-form-item v-if="editingId" label="状态">
            <el-select v-model="form.status" class="app-control-full">
              <el-option label="启用中" value="ACTIVE" />
              <el-option label="已归档" value="ARCHIVED" />
            </el-select>
          </el-form-item>
        </div>

        <div class="teachers-section">
          <div class="teachers-section__header">
            <strong>教师指派</strong>
            <el-button size="small" @click="addTeacherRow">添加教师</el-button>
          </div>
          <el-table :data="form.teachers" size="small" :empty-text="emptyDescription('noData', '教师')">
            <el-table-column type="index" label="序号" width="48" align="left" :index="plainIndex" />
            <el-table-column label="教师" min-width="280">
              <template #default="{ row }">
                <el-select v-model="row.teacherUserId" placeholder="选择教师" filterable class="app-control-full">
                  <el-option
                    v-for="t in activeTeachers"
                    :key="t.id"
                    :label="`${t.displayName} (${t.username})`"
                    :value="t.id"
                  />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="角色" min-width="160">
              <template #default="{ row }">
                <el-select v-model="row.role" class="app-control-full" @change="onRoleChange(row)">
                  <el-option label="班主任" value="HEAD" />
                  <el-option label="学科教师" value="SUBJECT" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="学科" min-width="280">
              <template #default="{ row }">
                <el-select
                  v-model="row.subjectId"
                  :disabled="row.role === 'HEAD'"
                  placeholder="选择学科"
                  filterable
                  class="app-control-full"
                >
                  <el-option
                    v-for="subject in subjectSelectOptions"
                    :key="subject.id"
                    :label="`${subject.name} (${subject.code})`"
                    :value="subject.id"
                  />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="" width="60" align="center">
              <template #default="{ $index }">
                <AppActionCell>
                  <el-button link type="danger" :disabled="form.teachers.length <= 1" @click="removeTeacherRow($index)">
                    删除
                  </el-button>
                </AppActionCell>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit(submitHandlers)">保存</el-button>
      </template>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { computed, onMounted, reactive, ref } from 'vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { resolveStatusOf } from '@/components/ui/statusPresentation';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  createAdminClass,
  deleteAdminClass,
  listAdminClasses,
  listSubjects,
  listTeachers,
  updateAdminClass,
} from '@/api/admin';
import type { AdminClass, AdminSubject, AdminTeacher, ClassTeacherInput, ClassTeacherRole } from '@/types/admin';
import type { ClassStatus } from '@/types/class';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import { useCrudTable, type CrudSubmitHandlers } from '@/composables/useCrudTable';
import { fetchAllPages } from '@/utils/listQuery';
import { indexWithPage, plainIndex } from '@/utils/tableIndex';

interface TeacherFormRow {
  teacherUserId: number | undefined;
  role: ClassTeacherRole;
  subjectId: number | undefined;
}

const teachers = ref<AdminTeacher[]>([]);
const subjects = ref<AdminSubject[]>([]);
const subjectSelectOptions = ref<AdminSubject[]>([]);
const searchQuery = ref('');
const statusFilter = ref<ClassStatus | ''>('');

const form = reactive({
  name: '',
  code: '',
  status: 'ACTIVE' as ClassStatus,
  teachers: [] as TeacherFormRow[],
});

const activeTeachers = computed(() => teachers.value.filter(item => item.status === 'ACTIVE'));
const activeSubjects = computed(() => subjects.value.filter(item => item.status === 'ACTIVE'));

const syncSubjectSelectOptions = (assignedTeachers: { subjectId: number | null; subjectName: string | null }[] = []) => {
  const byId = new Map(activeSubjects.value.map(item => [item.id, item]));
  for (const teacher of assignedTeachers) {
    if (teacher.subjectId && !byId.has(teacher.subjectId)) {
      byId.set(teacher.subjectId, {
        id: teacher.subjectId,
        name: teacher.subjectName || '已停用学科',
        code: '—',
        status: 'DISABLED',
        assignmentCount: 0,
        globalSubjectId: null,
        globalSubjectCode: null,
      });
    }
  }
  subjectSelectOptions.value = Array.from(byId.values());
};

const {
  loading,
  submitting,
  dialogVisible,
  editingId,
  rows,
  total,
  page,
  pageSize,
  refresh,
  openCreateDialog,
  openEditDialog,
  submit,
  toggleStatus: runToggleStatus,
  onSortChange,
  onFilterChange,
  onPageSizeChange,
} = useCrudTable<AdminClass, ClassStatus>({
  // 分页请求班级的同时并联拉取弹窗所需的教师/学科下拉（跨页取全量）
  fetchPage: async query => {
    const [pageResult, teacherOptions, subjectOptions] = await Promise.all([
      listAdminClasses(query),
      fetchAllPages(item => listTeachers(item)),
      fetchAllPages(item => listSubjects({ ...item, status: 'ACTIVE' })),
    ]);
    teachers.value = teacherOptions;
    subjects.value = subjectOptions;
    return pageResult;
  },
  defaultSortBy: 'id',
  defaultSortDir: 'desc',
  keyword: searchQuery,
  statusFilter,
  resetForm: () => {
    form.name = '';
    form.code = '';
    form.status = 'ACTIVE';
    form.teachers = [createEmptyTeacherRow()];
    editingId.value = null;
  },
  prepareCreate: () => syncSubjectSelectOptions(),
  fillEditForm: row => {
    form.name = row.name;
    form.code = row.code;
    form.status = row.status;
    form.teachers = row.teachers.length
      ? row.teachers.map(item => ({
          teacherUserId: item.teacherUserId,
          role: item.role,
          subjectId: item.subjectId ?? undefined,
        }))
      : [createEmptyTeacherRow()];
    syncSubjectSelectOptions(row.teachers);
  },
});

const onPageChange = (value: number) => {
  page.value = value;
  void refresh();
};

const createEmptyTeacherRow = (): TeacherFormRow => ({
  teacherUserId: undefined,
  role: 'SUBJECT',
  subjectId: undefined,
});

const onRoleChange = (row: TeacherFormRow) => {
  if (row.role === 'HEAD') {
    row.subjectId = undefined;
  }
};

const addTeacherRow = () => {
  form.teachers.push(createEmptyTeacherRow());
};

const removeTeacherRow = (index: number) => {
  if (form.teachers.length <= 1) return;
  form.teachers.splice(index, 1);
};

const toTeacherInputs = (): ClassTeacherInput[] | null => {
  const headCount = form.teachers.filter(item => item.role === 'HEAD').length;
  if (headCount > 1) {
    ElMessage.warning('每个班级最多只能有一名班主任');
    return null;
  }

  const inputs: ClassTeacherInput[] = [];
  const seen = new Set<number>();

  for (const row of form.teachers) {
    if (!row.teacherUserId) {
      ElMessage.warning('请为每行选择教师');
      return null;
    }
    if (seen.has(row.teacherUserId)) {
      ElMessage.warning('同一教师不能重复加入同一班级');
      return null;
    }
    seen.add(row.teacherUserId);

    if (row.role === 'SUBJECT' && !row.subjectId) {
      ElMessage.warning('学科教师必须选择学科');
      return null;
    }

    inputs.push({
      teacherUserId: row.teacherUserId,
      role: row.role,
      subjectId: row.role === 'SUBJECT' ? row.subjectId : null,
    });
  }

  if (!inputs.length) {
    ElMessage.warning('班级至少需要绑定一名教师');
    return null;
  }

  return inputs;
};

const submitHandlers: CrudSubmitHandlers = {
  validate: () => {
    if (!form.name.trim()) {
      ElMessage.warning('请输入班级名称');
      return false;
    }
    if (!editingId.value && !form.code.trim()) {
      ElMessage.warning('请输入班级代码');
      return false;
    }
    return toTeacherInputs() !== null;
  },
  create: () => createAdminClass({
    name: form.name.trim(),
    code: form.code.trim(),
    teachers: toTeacherInputs() ?? [],
  }),
  update: id => updateAdminClass(id, {
    name: form.name.trim(),
    status: form.status,
    teachers: toTeacherInputs() ?? [],
  }),
  createdMessage: '班级创建成功',
  updatedMessage: '班级更新成功',
};

const toggleStatus = (row: AdminClass) => {
  const nextStatus: ClassStatus = row.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';
  const teachersPayload: ClassTeacherInput[] = row.teachers.map(item => ({
    teacherUserId: item.teacherUserId,
    role: item.role,
    subjectId: item.subjectId,
  }));
  return runToggleStatus(
    row,
    () => updateAdminClass(row.id, { name: row.name, status: nextStatus, teachers: teachersPayload }),
    '班级状态更新成功',
  );
};

const remove = async (id: number) => {
  try {
    await ElMessageBox.confirm('确认删除该班级吗？班内有学生时将无法删除。', '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
    await deleteAdminClass(id);
    ElMessage.success('班级删除成功');
    await refresh();
  } catch {
    // cancelled or API error
  }
};

onMounted(refresh);
</script>

<style scoped>
.teacher-tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.teacher-tag {
  display: inline-flex;
  flex-direction: column;
  /* 双行标签内紧邻间距，非布局间距 */
  gap: var(--space-hairline);
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-md);
  background: var(--primary-light);
  color: var(--primary-color);
  font-size: var(--font-size-xs);
  font-weight: 700;
}

.teacher-tag em {
  font-style: normal;
  font-size: var(--font-size-xs);
  font-weight: 600;
  opacity: 0.8;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.teachers-section {
  margin-top: var(--space-4);
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}

.teachers-section__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-3);
}

@media (max-width: 768px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
