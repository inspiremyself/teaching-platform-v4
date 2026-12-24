<template>
  <div class="login-page">
    <div class="login-left">
      <div class="hero-panel">
        <p class="hero-eyebrow">教学与学习一体化平台</p>
        <h1 class="brand-title text-display">用统一教学工作空间串联实验、作业、考试与反馈闭环。</h1>
        <p class="brand-desc">覆盖实验、作业、考试、查重与成绩反馈，服务教师管理台与学生任务流的真实闭环。</p>

        <div class="feature-grid">
          <div class="feature-card">
            <span class="material-symbols-outlined">rule</span>
            <div>
              <h3>智能辅助批改</h3>
              <p>让批改、反馈与评分上下文更聚合。</p>
            </div>
          </div>
          <div class="feature-card">
            <span class="material-symbols-outlined">hub</span>
            <div>
              <h3>统一教学入口</h3>
              <p>统一资料、实验、作业与考试入口。</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="login-right">
      <div class="login-card">
        <div class="login-card-brand">
          <span class="material-symbols-outlined">school</span>
          <span>教学一体化平台</span>
        </div>
        <div class="login-card-header">
          <h2>欢迎登录</h2>
          <p>{{ headerDescription }}</p>
        </div>

        <div class="login-mode" role="group" aria-label="登录方式">
          <el-button
            class="app-custom-button login-mode__item"
            :class="{ 'login-mode__item--active': loginMode === 'account' }"
            :aria-pressed="loginMode === 'account'"
            @click="switchMode('account')"
          >账号登录</el-button>
          <el-button
            class="app-custom-button login-mode__item"
            :class="{ 'login-mode__item--active': loginMode === 'demo' }"
            :aria-pressed="loginMode === 'demo'"
            @click="switchMode('demo')"
          >演示账号</el-button>
        </div>

        <el-alert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" class="login-alert" />

        <el-form :model="form" :rules="rules" ref="formRef" label-position="top" size="large" @submit.prevent>
          <template v-if="loginMode === 'account'">
            <el-form-item label="机构账号或用户名" prop="username">
              <el-input v-model="form.username" placeholder="请输入用户名，例如 t9001 / 20260001" prefix-icon="User" />
            </el-form-item>

            <el-form-item label="密码" prop="password">
              <el-input v-model="form.password" type="password" placeholder="请输入密码" prefix-icon="Lock" show-password @keyup.enter="handleLogin" />
            </el-form-item>

            <el-form-item label="当前身份" prop="role" class="role-item">
              <template #label>
                <span class="role-label">
                  <span>当前身份</span>
                  <el-button class="app-custom-button school-code-toggle" @click.stop="toggleSchoolCode">
                    {{ schoolCodeVisible ? '收起学校编码' : '跨校同名账号？填写学校编码' }}
                  </el-button>
                </span>
              </template>
              <el-radio-group v-model="form.role" class="role-group">
                <el-radio-button value="TEACHER">教师</el-radio-button>
                <el-radio-button value="STUDENT">学生</el-radio-button>
                <el-radio-button value="SCHOOL_ADMIN">学校管理员</el-radio-button>
                <el-radio-button value="PLATFORM_ADMIN">平台超管</el-radio-button>
              </el-radio-group>
            </el-form-item>

            <el-form-item v-if="schoolCodeVisible" label="学校编码">
              <el-input
                ref="schoolCodeInputRef"
                v-model="form.schoolCode"
                placeholder="请输入学校编码"
                prefix-icon="School"
                @keyup.enter="handleLogin"
              />
            </el-form-item>

            <el-form-item>
              <el-button type="primary" @click="handleLogin" :loading="loading" class="login-btn">登录系统</el-button>
            </el-form-item>
          </template>

          <template v-else>
            <div class="demo-list">
              <el-button
                v-for="item in DEMO_ACCOUNTS"
                :key="item.role"
                class="app-custom-button demo-account"
                :class="{ 'demo-account--active': demoPickedRole === item.role }"
                :aria-pressed="demoPickedRole === item.role"
                @click="fillDemo(item.role)"
              >
                <span class="demo-account__main">
                  <span class="demo-account__role">{{ item.label }}</span>
                  <span class="demo-account__meta">{{ item.account }} · 密码 {{ item.password }}</span>
                </span>
                <span class="demo-account__action">{{ demoPickedRole === item.role ? '已填入' : '填入' }}</span>
              </el-button>
            </div>

            <el-form-item>
              <el-button
                type="primary"
                @click="handleLogin"
                :loading="loading"
                :disabled="!demoPickedRole"
                class="login-btn"
              >登录系统</el-button>
            </el-form-item>
          </template>
        </el-form>

        <div class="login-footer-tip">如需修改密码或重置账号，请联系系统管理员。</div>
      </div>
    </div>

    <footer class="login-footer">
      <span>© 2026 教学一体化平台</span>
      <div>
        <a href="javascript:void(0)" @click.prevent="showPlaceholder('帮助中心功能暂未开放')">帮助中心</a>
        <a href="javascript:void(0)" @click.prevent="showPlaceholder('机构账号登录功能暂未开放')">机构账号登录</a>
        <a href="javascript:void(0)" @click.prevent="showPlaceholder('隐私政策内容整理中')">隐私政策</a>
        <a href="javascript:void(0)" @click.prevent="showPlaceholder('服务条款内容整理中')">服务条款</a>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue';
import type { FormInstance, InputInstance } from 'element-plus';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { getToken } from '@/utils/authToken';
import { ApiError, clearKickedOutNotice, setKickedOutSuppression } from '@/utils/request';

const KICKED_OUT_NOTICE_KEY = 'kicked_out_notice';

const LOGIN_ERROR_MAP: Record<number, string> = {
  40101: '用户名、密码或角色错误',
  40103: '账号已停用，如有疑问请联系学校管理员',
  40901: '该账号已在其他设备登录，继续登录将使旧设备下线',
  40903: '该用户名在多个学校存在，请填写学校编码'
};

const authStore = useAuthStore();
const router = useRouter();
const formRef = ref<FormInstance>();
const schoolCodeInputRef = ref<InputInstance>();
const schoolCodeVisible = ref(false);
const loading = ref(false);
const errorMessage = ref('');

/** 登录方式：账号登录（真实账号）/ 演示账号，两模式互斥展示 */
type LoginMode = 'account' | 'demo';

/** 演示账号清单：角色名与账号值分离，供演示行渲染与填充逻辑共用 */
const DEMO_ACCOUNTS = [
  { role: 'TEACHER', label: '教师', account: 't9001', password: '123456' },
  { role: 'STUDENT', label: '学生', account: '20260001', password: '123456' },
  { role: 'SCHOOL_ADMIN', label: '校管', account: 'admin9001', password: '123456' },
  { role: 'PLATFORM_ADMIN', label: '平台超管', account: 'platform9001', password: '123456' }
] as const;

type DemoRole = (typeof DEMO_ACCOUNTS)[number]['role'];

const loginMode = ref<LoginMode>('account');
/** 演示模式当前已填入的角色；仅用于演示行高亮与登录按钮可用性 */
const demoPickedRole = ref<DemoRole | null>(null);

/** 副标题随登录方式切换，明确两种入口的差异 */
const headerDescription = computed(() =>
  loginMode.value === 'account'
    ? '请使用机构账号登录，并选择当前身份进入对应工作台。'
    : '选择一个内置演示账号并填入，再点击登录系统体验对应角色工作台。'
);

const form = reactive({
  username: '',
  password: '',
  role: 'TEACHER' as DemoRole,
  schoolCode: ''
});

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  role: [{ required: true, message: '请选择角色', trigger: 'change' }]
};

const performLogin = async (forceLogin = false) => {
  await authStore.login({
    username: form.username,
    password: form.password,
    role: form.role,
    forceLogin,
    // 学校编码仅属于账号登录模式；演示模式不发送，避免隐藏值干扰演示登录
    schoolCode: loginMode.value === 'account' ? form.schoolCode.trim() || undefined : undefined
  });
};

const isMessageBoxCancel = (value: unknown) => value === 'cancel' || value === 'close';

const resolveLoginError = (error: unknown) => {
  if (error instanceof ApiError) {
    return LOGIN_ERROR_MAP[error.code] || error.message || '登录失败，请检查账号、密码和当前身份是否正确';
  }
  const message = error instanceof Error ? error.message : '';
  return /status code 400/i.test(message)
    ? '登录失败，请检查账号、密码和当前身份是否正确'
    : message || '登录失败，请检查账号、密码和当前身份是否正确';
};

const handleLogin = async () => {
  if (!formRef.value) {
    return;
  }
  await formRef.value.validate(async valid => {
    if (!valid) {
      return;
    }
    loading.value = true;
    errorMessage.value = '';
    try {
      await performLogin();
      clearKickedOutNotice();
      ElMessage.success('登录成功');
      router.push(authStore.homePath);
    } catch (error) {
      if (error instanceof ApiError && error.code === 40903) {
        loginMode.value = 'account';
        schoolCodeVisible.value = true;
        errorMessage.value = LOGIN_ERROR_MAP[40903];
        await nextTick();
        schoolCodeInputRef.value?.focus();
        return;
      }
      if (error instanceof ApiError && error.code === 40901) {
        try {
          await ElMessageBox.confirm(error.message, '账号已在其他设备登录', {
            type: 'warning',
            confirmButtonText: '继续登录',
            cancelButtonText: '取消'
          });
          setKickedOutSuppression(true);
          try {
            await performLogin(true);
            clearKickedOutNotice();
            ElMessage.success('登录成功');
            await router.push(authStore.homePath);
          } finally {
            setKickedOutSuppression(false);
          }
          return;
        } catch (confirmError) {
          if (!isMessageBoxCancel(confirmError)) {
            errorMessage.value = resolveLoginError(confirmError);
          }
          return;
        }
      }
      errorMessage.value = resolveLoginError(error);
    } finally {
      loading.value = false;
    }
  });
};

const showPlaceholder = (message: string) => {
  ElMessage.info(message);
};

/** 切换登录方式：只改变可见区块，不清空任一模式的已输入值 */
const switchMode = (mode: LoginMode) => {
  if (loginMode.value === mode) {
    return;
  }
  loginMode.value = mode;
  errorMessage.value = '';
  if (mode === 'demo') {
    // 演示模式不需要学校编码入口，收起但保留账号模式已填值
    schoolCodeVisible.value = false;
  } else {
    demoPickedRole.value = null;
    // 已填写学校编码时回到账号模式自动展开，避免隐藏值被静默提交
    schoolCodeVisible.value = form.schoolCode.trim() !== '';
  }
};

/** 展开 / 收起学校编码输入；收起时清空，避免隐藏值参与登录 */
const toggleSchoolCode = () => {
  schoolCodeVisible.value = !schoolCodeVisible.value;
  if (!schoolCodeVisible.value) {
    form.schoolCode = '';
  }
};

/** 填入演示账号：同步角色、账号、密码，并提示已填入内容 */
const fillDemo = (role: DemoRole) => {
  const demo = DEMO_ACCOUNTS.find(item => item.role === role);
  if (!demo) {
    return;
  }
  demoPickedRole.value = role;
  form.role = role;
  form.username = demo.account;
  form.password = demo.password;
  errorMessage.value = '';
  ElMessage.success(`已填入${demo.label}演示账号 ${demo.account}`);
};

onMounted(async () => {
  const kickedOutNotice = sessionStorage.getItem(KICKED_OUT_NOTICE_KEY);
  if (!kickedOutNotice) {
    return;
  }
  sessionStorage.removeItem(KICKED_OUT_NOTICE_KEY);
  if (getToken()) {
    return;
  }
  errorMessage.value = `${kickedOutNotice}，当前设备已退出登录。`;
  await ElMessageBox.alert(
    '你的账号已在其他设备继续登录，当前设备已被强制下线。若这不是你的操作，请尽快修改密码或联系管理员。',
    '你已被下线',
    {
      type: 'error',
      confirmButtonText: '我知道了'
    }
  );
});
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--size-576);
  grid-template-rows: minmax(0, 1fr) auto;
  background: var(--color-surface-muted);
}

.login-left {
  padding: var(--space-12xl) var(--space-11xl) var(--space-13xl);
  background: radial-gradient(circle at top left, rgba(20, 184, 166, 0.28), transparent 35%), linear-gradient(135deg, var(--color-text-primary) 0%, var(--color-brand-teacher) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero-panel {
  max-width: var(--size-540);
  padding: var(--space-10xl);
  border-radius: var(--radius-xl);
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.08);
  box-shadow: 0 24px 80px rgba(15, 23, 42, 0.32);
  backdrop-filter: blur(18px);
}

.hero-eyebrow {
  margin: 0 0 var(--space-4);
  color: var(--color-teal-200);
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  font-weight: 700;
}

.brand-title {
  color: var(--color-text-inverse);
  margin: 0 0 var(--space-5xl);
}

.brand-desc {
  color: rgba(226, 232, 240, 0.82);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
  margin: 0;
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4xl);
  margin-top: var(--space-8xl);
}

.feature-card {
  display: flex;
  gap: var(--space-3);
  padding: var(--space-5xl);
  border-radius: var(--radius-xl);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--color-text-inverse);
}

.feature-card span {
  color: var(--color-teal-200);
}

.feature-card h3 {
  margin: 0 0 var(--space-md);
}

.feature-card p {
  margin: 0;
  color: rgba(226, 232, 240, 0.72);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-caption);
}

.login-right {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-12xl) var(--space-11xl) var(--space-13xl);
  background: var(--color-surface-muted);
}

.login-card {
  width: 100%;
  box-sizing: border-box;
  background: var(--color-surface);
  border-radius: var(--radius-xl);
  padding: var(--space-10xl);
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.06);
}

.login-card-brand {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-5);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
}

.login-card-brand .material-symbols-outlined {
  font-size: var(--font-size-xl);
}

.login-card-header {
  margin-bottom: var(--space-5);
}

.login-card-header h2 {
  color: var(--color-text-primary);
  margin: 0 0 var(--space-md);
}

.login-card-header p {
  color: var(--color-text-muted);
  font-size: var(--font-size-md);
  margin: 0;
}

/* 登录方式分段：与表单字段区分，强调「模式切换」 */
.login-mode {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-1);
  padding: var(--space-1);
  margin-bottom: var(--space-5);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
}

.login-mode__item {
  min-height: var(--control-height-md);
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--color-text-muted);
  font-family: inherit;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-standard), color var(--duration-fast) var(--ease-standard);
}

.login-mode__item:hover {
  color: var(--color-text-primary);
}

.login-mode__item:focus-visible {
  outline: 2px solid var(--color-brand-teacher);
  outline-offset: 2px;
}

.login-mode__item--active,
.login-mode__item--active:hover {
  background: var(--color-surface);
  color: var(--color-brand-teacher);
  box-shadow: var(--shadow-sm);
}

.login-alert {
  margin-bottom: var(--space-5);
}

.role-group {
  width: 100%;
}

.role-group :deep(.el-radio-button) {
  flex: 1;
}

.role-group :deep(.el-radio-button__inner) {
  width: 100%;
}

/* 身份标签行：左侧「当前身份」，右侧学校编码入口 */
.role-item {
  width: 100%;
}

.role-item :deep(.el-form-item__label) {
  width: 100%;
}

.role-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  width: 100%;
  flex-wrap: wrap;
}

.school-code-toggle {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-brand-teacher);
  font-family: inherit;
  font-size: var(--font-size-xs);
  cursor: pointer;
}

.school-code-toggle:hover {
  color: var(--color-brand-teacher-border);
}

.school-code-toggle:focus-visible {
  outline: 2px solid var(--color-brand-teacher);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

.demo-list {
  display: grid;
  gap: var(--space-2);
  margin-bottom: var(--space-5);
}

.demo-account {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-standard), background-color var(--duration-fast) var(--ease-standard);
}

.demo-account:hover {
  border-color: var(--color-border-strong);
}

.demo-account:focus-visible {
  outline: 2px solid var(--color-brand-teacher);
  outline-offset: 2px;
}

.demo-account--active,
.demo-account--active:hover {
  border-color: var(--color-brand-teacher-border);
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
}

.demo-account > span {
  justify-content: space-between;
}

.demo-account__main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--space-1);
}

.demo-account__role {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
}

.demo-account__meta {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  white-space: nowrap;
}

.demo-account--active .demo-account__meta {
  color: var(--color-brand-teacher);
}

.demo-account__action {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.demo-account--active .demo-account__action {
  color: var(--color-brand-teacher);
}

.login-btn {
  width: 100%;
  height: var(--control-height-xl);
  font-size: var(--font-size-md);
  font-weight: 600;
  border-radius: var(--radius-xl);
}

.login-footer-tip {
  margin-top: var(--space-4);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  text-align: center;
}

.login-footer {
  width: 100%;
  box-sizing: border-box;
  grid-column: 1 / -1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 var(--space-7) var(--space-6);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.login-footer div {
  display: flex;
  gap: var(--space-4);
}

.login-footer a {
  color: inherit;
  text-decoration: none;
}

@media (max-width: 900px) {
  .login-page {
    grid-template-columns: minmax(0, 1fr);
  }

  .login-left {
    display: none;
  }

  .login-right {
    width: 100%;
    min-width: 0;
    padding: var(--space-10xl) var(--space-5) var(--space-6);
  }

  .login-footer {
    padding: 0 var(--space-4) var(--space-4);
    flex-direction: column;
    gap: var(--space-2);
  }
}
</style>
