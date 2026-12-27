import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User } from '@/types'
import { getUserInfoApi, loginApi, registerApi, updateUserInfoApi } from '@/utils/api'

interface BackendUserInfo {
  id: number
  username: string
  email?: string
  avatar?: string
  nickname?: string
  createTime?: string
  lastLoginTime?: string
}

interface BackendResponse<T> {
  code: number
  data?: T
  message?: string
}

const toUser = (info: BackendUserInfo): User => ({
  id: info.id,
  username: info.username,
  email: info.email || '',
  avatar: info.avatar || '',
  nickname: info.nickname || undefined,
  createdAt: info.createTime || '',
  lastLoginAt: info.lastLoginTime || undefined
})

const persistUser = (value: User | null) => {
  if (value) {
    localStorage.setItem('user', JSON.stringify(value))
  } else {
    localStorage.removeItem('user')
  }
}

const errorMessageOf = (error: unknown, fallback: string): string => {
  const response = (error as { response?: { data?: { message?: string } } })?.response
  return response?.data?.message || fallback
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const token = ref<string | null>(localStorage.getItem('token'))
  const isLoggedIn = computed(() => !!token.value)

  const login = async (username: string, password: string) => {
    try {
      const res = await loginApi({ username, password }) as BackendResponse<{ token: string; userInfo: BackendUserInfo }>
      if (res && res.code === 200 && res.data && res.data.token && res.data.userInfo) {
        const backendUser = toUser(res.data.userInfo)
        user.value = backendUser
        token.value = res.data.token
        localStorage.setItem('token', res.data.token)
        persistUser(backendUser)
        return { success: true, user: backendUser }
      }
      return { success: false, error: (res && res.message) ? res.message : '登录失败' }
    } catch (error) {
      return { success: false, error: errorMessageOf(error, '登录失败，请稍后重试') }
    }
  }

  const register = async (username: string, email: string, password: string) => {
    try {
      const res = await registerApi({ username, email, password, confirmPassword: password }) as BackendResponse<string>
      if (res && res.code === 200) {
        return { success: true }
      }
      return { success: false, error: (res && res.message) ? res.message : '注册失败' }
    } catch (error) {
      return { success: false, error: errorMessageOf(error, '注册失败，请稍后重试') }
    }
  }

  /** 从后端拉取当前用户最新资料并同步本地登录态 */
  const fetchUserInfo = async (): Promise<User | null> => {
    try {
      const res = await getUserInfoApi() as BackendResponse<BackendUserInfo>
      if (res && res.code === 200 && res.data) {
        const backendUser = toUser(res.data)
        user.value = backendUser
        persistUser(backendUser)
        return backendUser
      }
      throw new Error(res?.message || '获取用户信息失败')
    } catch (error) {
      throw new Error(errorMessageOf(error, '获取用户信息失败'))
    }
  }

  /** 更新当前用户头像并落库，成功后同步本地登录态 */
  const updateAvatar = async (avatar: string): Promise<User> => {
    try {
      const res = await updateUserInfoApi({ avatar }) as BackendResponse<string>
      if (res && res.code === 200) {
        const current = user.value
        if (!current) {
          throw new Error('未登录')
        }
        const updated: User = { ...current, avatar }
        user.value = updated
        persistUser(updated)
        return updated
      }
      throw new Error(res?.message || '头像保存失败')
    } catch (error) {
      throw new Error(errorMessageOf(error, '头像保存失败'))
    }
  }

  const logout = () => {
    user.value = null
    token.value = null
    localStorage.removeItem('token')
    localStorage.removeItem('user')
  }

  const initAuth = () => {
    const savedUser = localStorage.getItem('user')
    if (savedUser && token.value) {
      user.value = JSON.parse(savedUser)
    }
  }

  return {
    user,
    token,
    isLoggedIn,
    login,
    register,
    fetchUserInfo,
    updateAvatar,
    logout,
    initAuth
  }
})
