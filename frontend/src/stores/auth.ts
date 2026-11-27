import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { getUserInfo, login as loginApi, updateProfile as updateProfileApi } from '@/api/auth';
import { getToken, setToken as persistToken } from '@/utils/authToken';
import { resolveHomePath } from '@/router/guardRules';
import type { LoginDto, UpdateProfilePayload, User } from '@/types/user';

export const useAuthStore = defineStore('auth', () => {
  const token = ref(getToken());
  const user = ref<User | null>(null);
  const permissions = ref<string[]>([]);

  const homePath = computed(() => resolveHomePath(user.value?.role));

  const setToken = (newToken: string) => {
    token.value = newToken;
    persistToken(newToken);
  };

  const login = async (data: LoginDto) => {
    const res = await loginApi(data);
    setToken(res.token);
    user.value = res.user;
    permissions.value = res.permissions;
    // 登录响应不含学校名等档案字段，补拉一次 /auth/me，避免壳层学校信息回退为平台名。
    await fetchUserInfo().catch(() => undefined);
  };

  const fetchUserInfo = async () => {
    if (!token.value) return;
    const res = await getUserInfo();
    user.value = res;
    permissions.value = res.permissions ?? permissions.value;
  };

  const updateProfile = async (data: UpdateProfilePayload) => {
    const res = await updateProfileApi(data);
    user.value = res;
    permissions.value = res.permissions ?? permissions.value;
    return res;
  };

  const logout = () => {
    token.value = '';
    user.value = null;
    permissions.value = [];
    localStorage.removeItem('token');
  };

  return { token, user, permissions, homePath, login, logout, fetchUserInfo, setToken, updateProfile };
});
