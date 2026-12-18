<template>
  <div class="page admin-schools workbench-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>学校管理</h1>
            <p>开通学校并创建首位校管；停用后该校账号将无法登录。</p>
          </div>
          <div class="workbench-header__actions">
            <el-button type="primary" @click="openCreate">开通学校</el-button>
          </div>
        </div>

        <div class="workbench-meta">
          <span class="workbench-meta__item"><strong>{{ p.total.value }}</strong> 学校总数</span>
        </div>
      </section>

      <AppToolbarCard>
        <div class="toolbar-row">
          <el-input
            :model-value="filterText('keyword')"
            placeholder="搜索学校名称或编码"
            clearable
            class="app-search-field"
            @change="onKeywordChange"
            @clear="onKeywordChange('')"
          />
          <el-select
            :model-value="filterText('status')"
            clearable
            placeholder="全部状态"
            class="app-filter-field"
            @change="onStatusChange"
          >
            <el-option label="启用中" value="ACTIVE" />
            <el-option label="已停用" value="DISABLED" />
          </el-select>
        </div>
      </AppToolbarCard>
    </div>

    <AppTableCard v-loading="loading">
      <el-table :data="p.rows.value" border stripe @sort-change="p.onSortChange">
        <el-table-column
          type="index"
          label="序号"
          width="48"
          align="left"
          fixed
          :index="indexWithPage(p.page.value, p.pageSize.value)"
        />
        <el-table-column label="学校" min-width="280" sortable="custom" prop="name" fixed>
          <template #default="{ row }">
            <div class="identity-cell">
              <strong class="app-table-title-cell" :title="row.name">{{ row.name }}</strong>
              <span>编码 {{ row.code }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="140">
          <template #default="{ row }">
            <AppStatusTag v-bind="resolveStatusOf('orgSchoolStatus', row.status)" />
          </template>
        </el-table-column>
        <el-table-column prop="adminUsername" label="首位校管" min-width="160">
          <template #default="{ row }">
            <span class="app-table-title-cell" :title="row.adminUsername">{{ row.adminUsername }}</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="160">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.adminSchools" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button
                link
                :type="row.status === 'ACTIVE' ? 'danger' : 'primary'"
                @click="toggleStatus(row)"
              >
                {{ row.status === 'ACTIVE' ? '停用' : '启用' }}
              </el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>

      <AppListPagination
        :page="p.page.value"
        :page-size="p.pageSize.value"
        :total="p.total.value"
        @update:page="onPageChange"
        @size-change="onPageSizeChange"
      />
    </AppTableCard>

    <AppDialog v-model="dialogVisible" size="sm" title="开通学校" @closed="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-form-item label="学校名称" prop="name">
          <el-input v-model="form.name" maxlength="128" placeholder="请输入学校名称" />
        </el-form-item>
        <el-form-item label="学校编码" prop="code">
          <el-input v-model="form.code" maxlength="64" placeholder="请输入学校编码" />
        </el-form-item>
        <el-form-item label="校管账号" prop="adminUsername">
          <el-input v-model="form.adminUsername" maxlength="64" placeholder="请输入校管账号" />
        </el-form-item>
        <el-form-item label="初始密码" prop="adminPassword">
          <el-input v-model="form.adminPassword" type="password" show-password placeholder="请输入初始密码" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitCreate">确认开通</el-button>
      </template>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { onMounted, reactive, ref } from 'vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import { resolveStatusOf } from '@/components/ui/statusPresentation';
import type { FormInstance } from 'element-plus';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  createPlatformSchool,
  listPlatformSchools,
  updatePlatformSchoolStatus,
} from '@/api/admin';
import type { CreateSchoolPayload, PlatformSchoolItem, SchoolStatus } from '@/types/admin';
import { usePagedList } from '@/composables/usePagedList';
import { indexWithPage } from '@/utils/tableIndex';

const p = usePagedList<PlatformSchoolItem>({
  fetch: query => listPlatformSchools(query),
  defaultSortBy: 'id',
  defaultSortDir: 'desc',
});
const loading = p.loading;

const submitting = ref(false);
const dialogVisible = ref(false);
const formRef = ref<FormInstance>();
const form = reactive<CreateSchoolPayload>({
  name: '',
  code: '',
  adminUsername: '',
  adminPassword: '',
});

const rules = {
  name: [
    { required: true, message: '请输入学校名称', trigger: 'blur' },
    { max: 128, message: '学校名称长度不能超过128个字符', trigger: 'blur' },
  ],
  code: [
    { required: true, message: '请输入学校编码', trigger: 'blur' },
    { max: 64, message: '学校编码长度不能超过64个字符', trigger: 'blur' },
  ],
  adminUsername: [
    { required: true, message: '请输入校管账号', trigger: 'blur' },
    { max: 64, message: '校管账号长度不能超过64个字符', trigger: 'blur' },
  ],
  adminPassword: [{ required: true, message: '请输入初始密码', trigger: 'blur' }],
};

const filterText = (key: string): string => {
  const value = p.filters.value[key];
  return typeof value === 'string' ? value : '';
};

const onKeywordChange = (value: unknown) => {
  p.setFilter('keyword', typeof value === 'string' && value.trim() ? value.trim() : undefined);
  void p.onFilterChange();
};

const onStatusChange = (value: unknown) => {
  p.setFilter('status', typeof value === 'string' && value ? value : undefined);
  void p.onFilterChange();
};

const onPageChange = (value: number) => {
  p.page.value = value;
  void p.load();
};

const onPageSizeChange = (size: number) => {
  void p.onPageSizeChange(size);
};

const resetForm = () => {
  form.name = '';
  form.code = '';
  form.adminUsername = '';
  form.adminPassword = '';
  formRef.value?.clearValidate();
};

const openCreate = () => {
  resetForm();
  dialogVisible.value = true;
};

const submitCreate = async () => {
  if (!formRef.value) {
    return;
  }
  await formRef.value.validate(async valid => {
    if (!valid) {
      return;
    }
    submitting.value = true;
    try {
      await createPlatformSchool({ ...form });
      ElMessage.success('学校已开通');
      dialogVisible.value = false;
      await p.load();
    } finally {
      submitting.value = false;
    }
  });
};

const toggleStatus = async (row: PlatformSchoolItem) => {
  const target: SchoolStatus = row.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
  try {
    await ElMessageBox.confirm(
      target === 'DISABLED'
        ? `停用后「${row.name}」的账号将无法登录，确认继续？`
        : `确认启用「${row.name}」？`,
      target === 'DISABLED' ? '停用学校' : '启用学校',
      { type: 'warning', confirmButtonText: '确认', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  await updatePlatformSchoolStatus(row.id, target);
  ElMessage.success(target === 'DISABLED' ? '学校已停用' : '学校已启用');
  await p.load();
};

const formatTime = (value: string) => (value ? value.replace('T', ' ').slice(0, 19) : '—');

onMounted(p.load);
</script>
