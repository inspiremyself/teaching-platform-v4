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
          <p>请使用机构账号登录，并选择当前身份进入对应工作台。</p>
        </div>

        <el-alert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" class="login-alert" />

        <el-form :model="form" :rules="rules" ref="formRef" label-position="top" size="large" @submit.prevent>
          <el-form-item label="机构账号或用户名" prop="username">
            <el-input v-model="form.username" placeholder="请输入用户名，例如 t9001 / 20260001" prefix-icon="User" />
          </el-form-item>

          <el-form-item label="密码" prop="password">
            <el-input v-model="form.password" type="password" placeholder="请输入密码" prefix-icon="Lock" show-password @keyup.enter="handleLogin" />
          </el-form-item>

          <el-form-item label="当前身份" prop="role">
            <el-radio-group v-model="form.role" class="role-group">
              <el-radio-button value="TEACHER">教师</el-radio-button>
              <el-radio-button value="STUDENT">学生</el-radio-button>
              <el-radio-button value="SCHOOL_ADMIN">学校管理员</el-radio-button>
              <el-radio-button value="PLATFORM_ADMIN">平台超管</el-radio-button>
            </el-radio-group>
          </el-form-item>

          <div class="school-code-entry">
            <el-button text class="school-code-toggle" @click="schoolCodeVisible = true">跨校同名账号？填写学校编码</el-button>
          </div>

          <el-form-item v-if="schoolCodeVisible" label="学校编码">
            <el-input
              ref="schoolCodeInputRef"
              v-model="form.schoolCode"
              placeholder="请输入学校编码"
              prefix-icon="School"
              @keyup.enter="handleLogin"
            />
          </el-form-item>

          <div class="demo-accounts">
            <p class="demo-accounts__title">演示账号 · 一键填充</p>
            <div class="demo-accounts__grid">
              <button
                v-for="item in DEMO_ACCOUNTS"
                :key="item.role"
                type="button"
                class="demo-account"
                :class="{ 'demo-account--active': form.role === item.role }"
                :aria-pressed="form.role === item.role"
                @click="fillDemo(item.role)"
              >
                <span class="demo-account__role">{{ item.label }}</span>
              </button>
            </div>
          </div>

          <el-form-item>
            <el-button type="primary" @click="handleLogin" :loading="loading" class="login-btn">登录系统</el-button>
          </el-form-item>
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
import { nextTick, onMounted, reactive, ref } from 'vue';
import type { FormInstance, InputInstance } from 'element-plus';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { ApiError } from '@/utils/request';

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

/** 演示账号清单：角色名与账号值分离，供快捷填充按钮与填充逻辑共用 */
const DEMO_ACCOUNTS = [
  { role: 'TEACHER', label: '教师', account: 't9001' },
  { role: 'STUDENT', label: '学生', account: '20260001' },
  { role: 'SCHOOL_ADMIN', label: '校管', account: 'admin9001' },
  { role: 'PLATFORM_ADMIN', label: '平台超管', account: 'platform9001' }
] as const;

type DemoRole = (typeof DEMO_ACCOUNTS)[number]['role'];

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
    schoolCode: form.schoolCode.trim() || undefined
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
      ElMessage.success('登录成功');
      router.push(authStore.homePath);
    } catch (error) {
      if (error instanceof ApiError && error.code === 40903) {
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
          await performLogin(true);
          ElMessage.success('登录成功');
          router.push(authStore.homePath);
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

const fillDemo = (role: DemoRole) => {
  form.role = role;
  form.username = DEMO_ACCOUNTS.find(item => item.role === role)?.account ?? '';
  form.password = '123456';
};

onMounted(async () => {
  const kickedOutNotice = sessionStorage.getItem(KICKED_OUT_NOTICE_KEY);
  if (!kickedOutNotice) {
    return;
  }
  sessionStorage.removeItem(KICKED_OUT_NOTICE_KEY);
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
  grid-template-columns: minmax(0, 1fr) 576px;
  grid-template-rows: minmax(0, 1fr) auto;
  background: var(--color-surface-muted);
}

.login-left {
  padding: 56px 48px 80px;
  background: radial-gradient(circle at top left, rgba(20, 184, 166, 0.28), transparent 35%), linear-gradient(135deg, var(--color-text-primary) 0%, var(--color-brand-teacher) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero-panel {
  max-width: 540px;
  padding: 40px;
  border-radius: var(--radius-xl);
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.08);
  box-shadow: 0 24px 80px rgba(15, 23, 42, 0.32);
  backdrop-filter: blur(18px);
}

.hero-eyebrow {
  margin: 0 0 16px;
  color: #99f6e4;
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  font-weight: 700;
}

.brand-title {
  color: var(--color-text-inverse);
  margin: 0 0 18px;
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
  gap: 14px;
  margin-top: 28px;
}

.feature-card {
  display: flex;
  gap: 12px;
  padding: 18px;
  border-radius: var(--radius-xl);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--color-text-inverse);
}

.feature-card span {
  color: #99f6e4;
}

.feature-card h3 {
  margin: 0 0 6px;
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
  padding: 56px 48px 80px;
  background: var(--color-surface-muted);
}

.login-card {
  width: 100%;
  box-sizing: border-box;
  background: var(--color-surface);
  border-radius: var(--radius-xl);
  padding: 40px;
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
  margin-bottom: 28px;
}

.login-card-header h2 {
  color: var(--color-text-primary);
  margin: 0 0 6px;
}

.login-card-header p {
  color: var(--color-text-muted);
  font-size: var(--font-size-md);
  margin: 0;
}

.login-alert {
  margin-bottom: 20px;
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

.school-code-entry {
  display: flex;
  justify-content: flex-end;
  margin: -8px 0 14px;
}

.school-code-toggle {
  font-size: var(--font-size-sm);
}

.demo-accounts {
  margin-bottom: var(--space-5);
  padding: var(--space-3);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
}

.demo-accounts__title {
  margin: 0 0 var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
}

.demo-accounts__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2);
}

.demo-account {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  min-height: 44px;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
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

.demo-account__role {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
}

.login-btn {
  width: 100%;
  height: 48px;
  font-size: var(--font-size-md);
  font-weight: 600;
  border-radius: var(--radius-xl);
}

.login-footer-tip {
  margin-top: 16px;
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
  padding: 0 32px 24px;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.login-footer div {
  display: flex;
  gap: 16px;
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
    padding: 40px 20px 24px;
  }

  .login-footer {
    padding: 0 16px 16px;
    flex-direction: column;
    gap: 8px;
  }
}
</style>
