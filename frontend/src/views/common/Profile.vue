<template>
  <div class="profile-page">
    <section class="workbench-header profile-hero">
      <div class="workbench-header__top profile-hero__top">
        <div class="workbench-header__main profile-hero__main">
          <h1>个人设置</h1>
          <p>这里集中维护你的真实账户资料、联系信息和密码安全，不再拆成伪标签页或假分区导航。</p>
        </div>
      </div>

      <div class="profile-summary-panel">
        <div class="profile-identity">
          <div class="profile-avatar">{{ user?.displayName?.charAt(0) || '?' }}</div>
          <div class="profile-identity__meta">
            <strong>{{ user?.displayName }}</strong>
            <span>{{ roleLabel }} · {{ user?.username }}</span>
            <small>{{ user?.email || '尚未填写邮箱' }}</small>
          </div>
        </div>

        <div class="profile-summary-grid">
          <article class="profile-summary-item">
            <span class="material-symbols-outlined">verified_user</span>
            <div>
              <strong>{{ roleLabel }}</strong>
              <p>当前账号已接入真实角色权限与首页跳转。</p>
            </div>
          </article>
          <article class="profile-summary-item">
            <span class="material-symbols-outlined">task_alt</span>
            <div>
              <strong>资料完成度 {{ profileCompletion }}%</strong>
              <p>{{ profileCompletionHint }}</p>
            </div>
          </article>
          <article class="profile-summary-item">
            <span class="material-symbols-outlined">lock_clock</span>
            <div>
              <strong>{{ securityStatusTitle }}</strong>
              <p>{{ securityStatusHint }}</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <div class="profile-grid">
      <aside class="profile-sidebar-card">
        <div class="profile-sidebar-head">
          <div class="sidebar-avatar">{{ user?.displayName?.charAt(0) || '?' }}</div>
          <h3>{{ user?.displayName }}</h3>
          <p>{{ roleLabel }} · {{ user?.username }}</p>
        </div>

        <div class="profile-sidebar-block">
          <span class="profile-sidebar-block__label">当前资料状态</span>
          <div class="profile-sidebar-progress">
            <div class="profile-sidebar-progress__track">
              <span :style="{ width: `${profileCompletion}%` }"></span><!-- 动态值：按资料完整度计算宽度 -->
            </div>
            <strong>{{ profileCompletion }}%</strong>
          </div>
          <p>{{ profileCompletionHint }}</p>
        </div>

        <div class="profile-overview-list">
          <article class="profile-overview-item">
            <span class="material-symbols-outlined">badge</span>
            <div>
              <strong>账户身份</strong>
              <p>{{ roleLabel }}，用户名 {{ user?.username }}</p>
            </div>
          </article>
          <article class="profile-overview-item">
            <span class="material-symbols-outlined">mail</span>
            <div>
              <strong>联系方式</strong>
              <p>{{ user?.email || '邮箱未填写' }} / {{ user?.phone || '手机号未填写' }}</p>
            </div>
          </article>
          <article class="profile-overview-item">
            <span class="material-symbols-outlined">lock_clock</span>
            <div>
              <strong>密码状态</strong>
              <p>{{ securityStatusHint }}</p>
            </div>
          </article>
        </div>
      </aside>

      <section class="profile-content">
        <section class="profile-section-intro">
          <div>
            <span class="profile-section-intro__label">资料维护</span>
            <h2>基本资料</h2>
            <p>优先维护姓名、联系方式和个人简介，这些信息会直接影响教师/学生空间中的真实展示。</p>
          </div>
          <el-tag type="success" effect="plain">{{ roleLabel }}</el-tag>
        </section>

        <el-card id="profile-basics" class="profile-card" shadow="never">
          <template #header>
            <div class="card-header-row card-header-row--aligned-start">
              <div>
                <span>账户资料</span>
                <p>所有字段均保存到当前真实账户资料中，保存后会同步影响个人展示信息。</p>
              </div>
              <span class="profile-card__hint">先完成基本资料，再根据需要更新密码。</span>
            </div>
          </template>
          <el-alert v-if="profileFeedback" :type="profileFeedback.type" :title="profileFeedback.message" :closable="false" class="feedback-alert" />
          <el-form :model="profileForm" label-position="top" class="profile-form" @submit.prevent="saveProfile">
            <div class="profile-form-grid">
              <el-form-item label="用户名">
                <el-input :model-value="user?.username || ''" disabled />
              </el-form-item>
              <el-form-item label="角色">
                <el-input :model-value="roleLabel" disabled />
              </el-form-item>
              <el-form-item label="姓名">
                <el-input v-model="profileForm.displayName" placeholder="请输入姓名" />
              </el-form-item>
              <el-form-item label="邮箱">
                <el-input v-model="profileForm.email" placeholder="请输入邮箱" />
              </el-form-item>
              <el-form-item label="手机号">
                <el-input v-model="profileForm.phone" placeholder="请输入手机号" />
              </el-form-item>
              <el-form-item label="办公时间 / 联系提示">
                <el-input v-model="profileForm.officeHours" placeholder="请输入办公时间或联系提示" />
              </el-form-item>
              <el-form-item label="个人简介" class="profile-form-grid__full">
                <el-input v-model="profileForm.bio" type="textarea" :rows="5" placeholder="请输入个人简介" />
              </el-form-item>
            </div>
            <div class="profile-actions">
              <el-button type="primary" :loading="savingProfile" @click="saveProfile">保存资料</el-button>
            </div>
          </el-form>
        </el-card>

        <section class="profile-section-intro profile-section-intro--security">
          <div>
            <span class="profile-section-intro__label">账户安全</span>
            <h2>密码与安全</h2>
            <p>这里直接走真实改密接口，主要处理密码更新，不再伪装成额外的“设置标签页”。</p>
          </div>
          <span class="security-score">安全评分：{{ user?.mustChangePassword ? '需尽快处理' : '状态良好' }}</span>
        </section>

        <el-card id="profile-security" class="profile-card" shadow="never">
          <template #header>
            <div class="card-header-row card-header-row--aligned-start">
              <div>
                <span>修改登录密码</span>
                <p>提交后会立即调用真实改密接口；如系统提示必须改密，建议优先在这里完成处理。</p>
              </div>
              <span class="profile-card__hint">密码更新成功后会立刻清空当前输入。</span>
            </div>
          </template>
          <el-alert v-if="passwordFeedback" :type="passwordFeedback.type" :title="passwordFeedback.message" :closable="false" class="feedback-alert" />
          <el-form :model="pwdForm" label-position="top" class="security-form" @submit.prevent="changePassword">
            <el-form-item label="当前密码">
              <el-input v-model="pwdForm.oldPassword" type="password" show-password placeholder="请输入当前密码" />
            </el-form-item>
            <el-form-item label="新密码">
              <el-input v-model="pwdForm.newPassword" type="password" show-password placeholder="请输入新密码" />
            </el-form-item>
            <el-form-item label="确认密码">
              <el-input v-model="pwdForm.confirmPassword" type="password" show-password placeholder="请再次输入新密码" />
            </el-form-item>
            <div class="password-strength">
              <span class="strength-bar strength-bar--active"></span>
              <span class="strength-bar strength-bar--active"></span>
              <span class="strength-bar" :class="{ 'strength-bar--active': pwdForm.newPassword.length >= 8 }"></span>
              <span class="strength-bar" :class="{ 'strength-bar--active': pwdForm.newPassword.length >= 12 }"></span>
            </div>
            <div class="profile-actions">
              <el-button type="primary" :loading="changing" @click="changePassword">保存新密码</el-button>
            </div>
          </el-form>
        </el-card>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import { changePassword as changePasswordApi } from '@/api/auth';
import { useAuthStore } from '@/stores/auth';

const authStore = useAuthStore();
const { user } = storeToRefs(authStore);
const roleLabel = computed(() => {
  switch (user.value?.role) {
    case 'TEACHER':
      return '教师用户';
    case 'STUDENT':
      return '学生用户';
    case 'SCHOOL_ADMIN':
      return '学校管理员';
    case 'PLATFORM_ADMIN':
      return '平台超管';
    default:
      return '用户';
  }
});
const changing = ref(false);
const savingProfile = ref(false);
const profileFeedback = ref<{ type: 'success' | 'error'; message: string } | null>(null);
const passwordFeedback = ref<{ type: 'success' | 'error' | 'warning'; message: string } | null>(null);

const profileCompletion = computed(() => {
  const fields = [profileForm.displayName, profileForm.email, profileForm.phone, profileForm.officeHours, profileForm.bio];
  const filled = fields.filter(value => value.trim()).length;
  return Math.round((filled / fields.length) * 100);
});

const profileCompletionHint = computed(() => {
  if (profileCompletion.value === 100) {
    return '联系信息、办公提示和个人简介都已完善。';
  }
  if (profileCompletion.value >= 60) {
    return '建议继续补全办公提示和简介，减少沟通往返。';
  }
  return '当前资料仍较简略，建议先补齐邮箱、手机和联系说明。';
});

const securityStatusTitle = computed(() => (user.value?.mustChangePassword ? '建议尽快更新密码' : '当前密码状态稳定'));
const securityStatusHint = computed(() => (user.value?.mustChangePassword
  ? '系统标记该账号需要尽快修改密码，建议立即完成。'
  : '如近期无密码调整需求，可继续保持当前登录凭据。'));

const profileForm = reactive({
  displayName: '',
  email: '',
  phone: '',
  officeHours: '',
  bio: ''
});

watch(
  user,
  currentUser => {
    profileForm.displayName = currentUser?.displayName ?? '';
    profileForm.email = currentUser?.email ?? '';
    profileForm.phone = currentUser?.phone ?? '';
    profileForm.officeHours = currentUser?.officeHours ?? '';
    profileForm.bio = currentUser?.bio ?? '';
  },
  { immediate: true }
);

const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' });

const saveProfile = async () => {
  if (!profileForm.displayName.trim()) {
    ElMessage.warning('姓名不能为空');
    return;
  }
  savingProfile.value = true;
  profileFeedback.value = null;
  try {
    await authStore.updateProfile({
      displayName: profileForm.displayName,
      email: profileForm.email,
      phone: profileForm.phone,
      officeHours: profileForm.officeHours,
      bio: profileForm.bio
    });
    profileFeedback.value = { type: 'success', message: '个人资料已更新。' };
    ElMessage.success('个人资料已保存');
  } catch (error) {
    const message = error instanceof Error ? error.message : '个人资料保存失败';
    profileFeedback.value = { type: 'error', message };
  } finally {
    savingProfile.value = false;
  }
};

const changePassword = async () => {
  passwordFeedback.value = null;
  if (!pwdForm.oldPassword || !pwdForm.newPassword) {
    passwordFeedback.value = { type: 'warning', message: '请填写完整密码信息' };
    ElMessage.warning('请填写完整密码信息');
    return;
  }
  if (pwdForm.newPassword !== pwdForm.confirmPassword) {
    passwordFeedback.value = { type: 'warning', message: '两次输入的新密码不一致' };
    ElMessage.warning('两次输入的新密码不一致');
    return;
  }
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,64}$/.test(pwdForm.newPassword)) {
    passwordFeedback.value = { type: 'warning', message: '新密码需 8-64 位，且同时包含字母和数字' };
    ElMessage.warning('新密码需 8-64 位，且同时包含字母和数字');
    return;
  }
  changing.value = true;
  try {
    await changePasswordApi({ oldPassword: pwdForm.oldPassword, newPassword: pwdForm.newPassword });
    passwordFeedback.value = { type: 'success', message: '密码修改成功' };
    ElMessage.success('密码修改成功');
    pwdForm.oldPassword = '';
    pwdForm.newPassword = '';
    pwdForm.confirmPassword = '';
  } catch {
    passwordFeedback.value = { type: 'error', message: '密码修改失败，请检查当前密码是否正确' };
    ElMessage.error('密码修改失败，请检查当前密码是否正确');
  } finally {
    changing.value = false;
  }
};
</script>

<style scoped>
.profile-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.profile-hero {
  gap: var(--space-5xl);
}

.profile-hero__top {
  align-items: flex-start;
}

.profile-section-intro__label,
.profile-sidebar-block__label {
  display: inline-flex;
  align-items: center;
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: var(--color-brand-teacher);
}

.profile-summary-panel {
  display: grid;
  grid-template-columns: minmax(var(--size-240), var(--size-320)) minmax(0, 1fr);
  gap: var(--space-4);
  align-items: stretch;
}

.profile-identity {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: var(--space-4xl);
  padding: var(--space-5xl) var(--space-5);
  min-height: var(--size-148);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-xl);
  background: linear-gradient(180deg, var(--color-surface) 0%, var(--color-blue-50) 100%);
}

.profile-identity__meta {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.profile-avatar,
.sidebar-avatar {
  width: var(--size-52);
  height: var(--size-52);
  border-radius: var(--radius-xl);
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-info));
  color: var(--color-text-inverse);
  font-size: var(--font-size-2xl);
  font-weight: 700;
}

.profile-identity__meta small {
  color: var(--color-text-placeholder);
  font-size: var(--font-size-sm);
}

.profile-identity strong,
.profile-sidebar-head h3 {
  display: block;
  color: var(--color-text-primary);
}

.profile-identity span,
.profile-sidebar-head p {
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.profile-summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-3);
}

.profile-summary-item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-xl);
  background: var(--color-bg-app);
}

.profile-summary-item .material-symbols-outlined {
  font-size: var(--font-size-2xl);
  color: var(--color-brand-teacher);
}

.profile-summary-item strong {
  display: block;
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  font-weight: 700;
}

.profile-summary-item p {
  margin: var(--space-1) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.profile-grid {
  display: grid;
  grid-template-columns: var(--size-280) minmax(0, 1fr);
  gap: var(--space-5);
}

.profile-sidebar-card,
.profile-card {
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  box-shadow: var(--shadow-lg);
}

.profile-sidebar-card {
  padding: var(--space-6xl);
  display: flex;
  flex-direction: column;
  gap: var(--space-5xl);
  position: sticky;
  top: 24px;
  align-self: start;
}

.profile-sidebar-head {
  text-align: center;
}

.sidebar-avatar {
  margin: 0 auto var(--space-4xl);
}

.profile-sidebar-head p {
  margin: var(--space-md) 0 0;
}

.profile-sidebar-block {
  padding: var(--space-4xl) var(--space-4);
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-border);
  background: var(--color-bg-app);
}

.profile-sidebar-block p {
  margin: var(--space-2xl) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.profile-sidebar-progress {
  display: flex;
  align-items: center;
  gap: var(--space-2xl);
  margin-top: var(--space-2xl);
}

.profile-sidebar-progress strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-bold);
}

.profile-sidebar-progress__track {
  flex: 1;
  height: var(--size-8);
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--color-border-soft);
}

.profile-sidebar-progress__track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--color-brand-teacher-accent), var(--color-brand-teacher));
}

.profile-overview-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xl);
}

.profile-overview-item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2xl);
  padding: var(--space-3) var(--space-4xl);
  border-radius: var(--radius-xl);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.profile-overview-item .material-symbols-outlined {
  margin-top: var(--space-2xs);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-base);
}

.profile-overview-item strong {
  display: block;
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  font-weight: 700;
}

.profile-overview-item p {
  margin: var(--space-1) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.profile-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-4xl);
}

.profile-section-intro {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
}

.profile-section-intro h2 {
  margin: var(--space-md) 0 0;
  color: var(--color-text-primary);
}

.profile-section-intro p {
  margin: var(--space-md) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 700;
  gap: var(--space-4);
}

.card-header-row--aligned-start {
  align-items: flex-start;
}

.card-header-row p {
  margin: var(--space-md) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  font-weight: 500;
}

.profile-card__hint {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
  text-align: right;
}

.feedback-alert {
  margin-bottom: var(--space-5);
}

.profile-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-5xl);
}

.profile-form-grid__full {
  grid-column: 1 / -1;
}

.profile-actions {
  display: flex;
  justify-content: flex-end;
}

.security-score {
  font-size: var(--font-size-sm);
  color: var(--color-brand-teacher);
  font-weight: 700;
}

.security-form {
  max-width: var(--size-560);
}

.password-strength {
  display: flex;
  gap: var(--space-md);
  margin: var(--space-2) 0 var(--space-5xl);
}

.strength-bar {
  flex: 1;
  height: var(--size-6);
  border-radius: var(--radius-pill);
  background: var(--color-border);
}

.strength-bar--active {
  background: linear-gradient(90deg, var(--color-brand-teacher-accent), var(--color-brand-teacher));
}

@media (max-width: 1024px) {
  .profile-summary-panel,
  .profile-summary-grid,
  .profile-grid {
    grid-template-columns: 1fr;
  }

  .profile-sidebar-card {
    position: static;
  }

  .profile-form-grid {
    grid-template-columns: 1fr;
  }

  .profile-hero__top,
  .profile-section-intro,
  .card-header-row {
    flex-direction: column;
    align-items: flex-start;
  }

  .profile-card__hint {
    text-align: left;
  }
}
</style>
