<template>
  <div class="page admin-teachers workbench-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>教师管理</h1>
            <p>维护本校教师账号、姓名与启停状态。</p>
          </div>
          <div class="workbench-header__actions">
            <el-button type="primary" @click="openCreateDialog">
              <span class="material-symbols-outlined app-icon--sm app-icon--leading">person_add</span>
              新增教师
            </el-button>
          </div>
        </div>

        <div class="workbench-meta">
          <span class="workbench-meta__item"><strong>{{ total }}</strong> 教师总数</span>
        </div>
      </section>

      <AppFilterToolbar
        :model-value="searchQuery"
        search-placeholder="搜索账号或姓名"
        @search="onKeywordSearch"
        @clear="resetFilters"
      >
        <el-select v-model="statusFilter" clearable placeholder="全部状态" class="app-filter-field" @change="onFilterChange">
          <el-option label="在职" value="ACTIVE" />
          <el-option label="停用" value="DISABLED" />
        </el-select>
      </AppFilterToolbar>
    </div>

    <AppTableCard>
      <el-table :data="rows" v-loading="loading" :empty-text="emptyDescription('noData', '教师数据')" @sort-change="onSortChange">
        <el-table-column type="index" label="序号" width="48" align="left" fixed :index="indexWithPage(page, pageSize)" />
        <el-table-column prop="displayName" label="教师" min-width="280" sortable="custom" fixed>
          <template #default="{ row }">
            <div class="identity-cell">
              <strong class="app-table-title-cell" :title="row.displayName">{{ row.displayName }}</strong>
              <span>账号 {{ row.username }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="140">
          <template #default="{ row }">
            <AppStatusTag v-bind="resolveStatusOf('orgTeacherStatus', row.status)" />
          </template>
        </el-table-column>
        <el-table-column prop="classCount" label="关联班级" min-width="160" />
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.adminTeachers" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button link type="primary" @click="openEditDialog(row)">编辑</el-button>
              <el-button v-if="row.status === 'ACTIVE'" link type="danger" @click="toggleStatus(row)">停用</el-button>
              <el-button v-else link type="primary" @click="toggleStatus(row)">启用</el-button>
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

    <AppDialog v-model="dialogVisible" size="sm" :title="editingId ? '编辑教师' : '新增教师'">
      <el-form label-position="top">
        <el-form-item v-if="!editingId" label="账号">
          <el-input v-model="form.username" placeholder="例如 t9003" />
        </el-form-item>
        <el-form-item label="姓名">
          <el-input v-model="form.displayName" placeholder="请输入教师姓名" />
        </el-form-item>
        <el-form-item v-if="!editingId" label="初始密码">
          <el-input v-model="form.password" show-password placeholder="默认可用 123456" />
        </el-form-item>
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
import { onMounted, reactive, ref } from 'vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { resolveStatusOf } from '@/components/ui/statusPresentation';
import { ElMessage } from 'element-plus';
import { changeTeacherStatus, createTeacher, listTeachers, updateTeacher } from '@/api/admin';
import type { AdminTeacher, TeacherStatus } from '@/types/admin';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppFilterToolbar from '@/components/ui/AppFilterToolbar.vue';
import { useCrudTable, type CrudSubmitHandlers } from '@/composables/useCrudTable';
import { indexWithPage } from '@/utils/tableIndex';

const searchQuery = ref('');
const statusFilter = ref<TeacherStatus | ''>('');

const onKeywordSearch = (value: string): void => {
  searchQuery.value = value;
  onFilterChange();
};

const resetFilters = (): void => {
  searchQuery.value = '';
  statusFilter.value = '';
  onFilterChange();
};

const form = reactive({
  username: '',
  displayName: '',
  password: '123456',
});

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
} = useCrudTable<AdminTeacher, TeacherStatus>({
  fetchPage: query => listTeachers(query),
  defaultSortBy: 'username',
  defaultSortDir: 'asc',
  keyword: searchQuery,
  statusFilter,
  resetForm: () => {
    form.username = '';
    form.displayName = '';
    form.password = '123456';
    editingId.value = null;
  },
  fillEditForm: row => {
    form.displayName = row.displayName;
  },
});

const onPageChange = (value: number) => {
  page.value = value;
  void refresh();
};

const submitHandlers: CrudSubmitHandlers = {
  validate: () => {
    if (!form.displayName.trim()) {
      ElMessage.warning('请输入教师姓名');
      return false;
    }
    if (!editingId.value && (!form.username.trim() || !form.password.trim())) {
      ElMessage.warning('请填写账号和初始密码');
      return false;
    }
    return true;
  },
  create: () => createTeacher({
    username: form.username.trim(),
    displayName: form.displayName.trim(),
    password: form.password.trim(),
  }),
  update: id => updateTeacher(id, { displayName: form.displayName.trim() }),
  createdMessage: '教师创建成功',
  updatedMessage: '教师信息已更新',
};

const toggleStatus = (row: AdminTeacher) => {
  const nextStatus: TeacherStatus = row.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
  return runToggleStatus(row, () => changeTeacherStatus(row.id, nextStatus), '教师状态已更新');
};

onMounted(refresh);
</script>
