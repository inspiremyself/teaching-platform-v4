<template>
  <div class="page admin-dashboard workbench-page">
    <section class="workbench-header sticky-page-header">
      <div class="workbench-header__top">
        <div class="workbench-header__main">
          <h1>校管工作台</h1>
          <p>{{ schoolName }} — 本校组织数据摘要</p>
        </div>
        <div class="workbench-header__actions">
          <el-button type="primary" :loading="loading" @click="loadSummary">刷新</el-button>
        </div>
      </div>

      <div class="workbench-meta">
        <span class="workbench-meta__item"><strong>{{ teacherCount }}</strong> 教师</span>
        <span class="workbench-meta__item"><strong>{{ classCount }}</strong> 班级</span>
        <span class="workbench-meta__item"><strong>{{ studentCount }}</strong> 学生</span>
        <span class="workbench-meta__item"><strong>{{ activeTeacherCount }}</strong> 在职教师</span>
        <span class="workbench-meta__item"><strong>{{ activeClassCount }}</strong> 启用班级</span>
      </div>
    </section>

    <div class="admin-summary-grid" v-loading="loading">
      <article class="summary-card">
        <span class="material-symbols-outlined summary-card__icon">badge</span>
        <div>
          <div class="summary-card__label">教师总数</div>
          <strong class="summary-card__value">{{ teacherCount }}</strong>
          <p>{{ activeTeacherCount }} 名在职 · {{ disabledTeacherCount }} 名停用</p>
        </div>
        <router-link to="/admin/teachers" class="summary-card__link">管理教师</router-link>
      </article>

      <article class="summary-card">
        <span class="material-symbols-outlined summary-card__icon">groups</span>
        <div>
          <div class="summary-card__label">班级总数</div>
          <strong class="summary-card__value">{{ classCount }}</strong>
          <p>{{ activeClassCount }} 个启用 · {{ archivedClassCount }} 个归档</p>
        </div>
        <router-link to="/admin/classes" class="summary-card__link">管理班级</router-link>
      </article>

      <article class="summary-card">
        <span class="material-symbols-outlined summary-card__icon">person</span>
        <div>
          <div class="summary-card__label">学生总数</div>
          <strong class="summary-card__value">{{ studentCount }}</strong>
          <p>{{ activeStudentCount }} 名启用 · {{ disabledStudentCount }} 名停用</p>
        </div>
        <router-link to="/admin/students" class="summary-card__link">管理学生</router-link>
      </article>

      <article class="summary-card">
        <span class="material-symbols-outlined summary-card__icon">domain</span>
        <div>
          <div class="summary-card__label">学校信息</div>
          <strong class="summary-card__value">{{ schoolName }}</strong>
          <p>编码 {{ schoolCode || '—' }}</p>
        </div>
        <router-link to="/admin/school" class="summary-card__link">编辑学校</router-link>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { getSchool, listAdminClasses, listAdminStudents, listTeachers } from '@/api/admin';
import type { ListQueryParams, ListResult } from '@/types/list';
import { useAuthStore } from '@/stores/auth';

const authStore = useAuthStore();
const { user } = storeToRefs(authStore);

const loading = ref(false);
const teacherCount = ref(0);
const activeTeacherCount = ref(0);
const disabledTeacherCount = ref(0);
const classCount = ref(0);
const activeClassCount = ref(0);
const archivedClassCount = ref(0);
const studentCount = ref(0);
const activeStudentCount = ref(0);
const disabledStudentCount = ref(0);
const schoolCode = ref('');

const schoolName = computed(() => user.value?.schoolName || '本校');

/** 列表接口已服务端分页：概览只取 total，停用/归档数由「总数 − 启用数」得出。 */
const countAll = async (
  fetch: (params: ListQueryParams) => Promise<ListResult<unknown>>,
  status?: string,
) => (await fetch({ page: 1, pageSize: 1, status })).total;

const loadSummary = async () => {
  loading.value = true;
  try {
    const [teachers, activeTeachers, classes, activeClasses, students, activeStudents, schoolRes] =
      await Promise.all([
        countAll(listTeachers),
        countAll(listTeachers, 'ACTIVE'),
        countAll(listAdminClasses),
        countAll(listAdminClasses, 'ACTIVE'),
        countAll(listAdminStudents),
        countAll(listAdminStudents, 'ACTIVE'),
        getSchool(),
      ]);

    teacherCount.value = teachers;
    activeTeacherCount.value = activeTeachers;
    disabledTeacherCount.value = teachers - activeTeachers;

    classCount.value = classes;
    activeClassCount.value = activeClasses;
    archivedClassCount.value = classes - activeClasses;

    studentCount.value = students;
    activeStudentCount.value = activeStudents;
    disabledStudentCount.value = students - activeStudents;

    schoolCode.value = schoolRes.code;
  } finally {
    loading.value = false;
  }
};

onMounted(loadSummary);
</script>

<style scoped>
.admin-summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

.summary-card {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: var(--space-4);
  align-items: start;
  padding: var(--space-5);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  box-shadow: var(--shadow-lg);
}

.summary-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-lg);
  background: var(--primary-light);
  color: var(--primary-color);
  font-size: var(--font-size-2xl);
}

.summary-card__label {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.summary-card__value {
  display: block;
  margin-top: var(--space-1);
  color: var(--color-text-primary);
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
}

.summary-card p {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.summary-card__link {
  align-self: center;
  color: var(--primary-color);
  font-size: var(--font-size-sm);
  font-weight: 700;
  text-decoration: none;
}

@media (max-width: 900px) {
  .admin-summary-grid {
    grid-template-columns: 1fr;
  }
}
</style>
