import type { MessageApiInjection } from 'naive-ui'
import type { R } from '~/types'
import { createDiscreteApi } from 'naive-ui'
import { computed } from 'vue'
import { getNaiveTheme, getNaiveThemeOverrides, useHtmlDark } from '~/utils/naiveTheme'

type DiscreteMessage = Pick<MessageApiInjection, 'error'>

/**
 * 接口报错的统一提示。页面可能还没挂载（拿不到 useMessage），所以用 Naive 的 discrete API；
 * 首次报错时才创建、只在浏览器里创建，并跟随明暗主题（不跟随的话深色模式下弹出来的是浅色）
 */
let discreteMessage: DiscreteMessage | null = null
const getDiscreteMessage = (): DiscreteMessage => {
  if (discreteMessage) return discreteMessage
  if (!import.meta.client || !document.body) return { error: () => {} }

  const htmlDark = useHtmlDark()
  const { message } = createDiscreteApi(['message'], {
    configProviderProps: computed(() => ({
      theme: getNaiveTheme(htmlDark.value),
      themeOverrides: getNaiveThemeOverrides(htmlDark.value)
    }))
  })
  discreteMessage = message
  return message
}

/**
 * API 请求封装
 *
 * SSR 时使用 runtimeConfig.apiBase（服务端直连后端）
 * CSR 时使用 runtimeConfig.public.apiBase（通过 devProxy 代理）
 */
export const useApi = () => {
  const config = useRuntimeConfig()
  const baseURL = import.meta.server
    ? (config.apiBase as string)
    : (config.public.apiBase as string)

  const request = async <T = any>(
    url: string,
    options: Record<string, any> = {}
  ): Promise<T> => {
    try {
      // 注入 Authorization header
      const authStore = useAuthStore()
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...options.headers
      }
      if (authStore.token) {
        headers['Authorization'] = `Bearer ${authStore.token}`
      }

      const response = await $fetch<T>(url, {
        baseURL,
        credentials: 'include',
        headers,
        ...options
      })

      const res = response as any
      if (res?.code !== undefined && res.code !== 200) {
        throw createError({
          statusCode: res.code,
          statusMessage: res.msg || '请求失败'
        })
      }

      return response
    } catch (error: any) {
      // 客户端统一弹出后端错误信息
      if (import.meta.client && error.statusMessage) {
        getDiscreteMessage().error(error.statusMessage)
      }
      // 登录失效：只在浏览器里清登录态并回首页（SSR 阶段的跳转由页面自己决定）
      if (import.meta.client && error.statusCode === 401) {
        const authStore = useAuthStore()
        authStore.logout()
        navigateTo('/')
      }
      throw error
    }
  }

  const get = async <T = any>(url: string, params?: Record<string, any>) => {
    const res = await request<R<T>>(url, { method: 'GET', query: params })
    return res.data
  }

  const getPage = <T = any>(url: string, params?: Record<string, any>) => {
    return request<{ total: number; rows: T[] }>(url, { method: 'GET', query: params })
  }

  const postPage = <T = any>(url: string, data?: Record<string, any>) => {
    // 无参调用也发 {} body：@RequestBody 必填，body 缺失后端报 Required request body is missing
    return request<{ total: number; rows: T[] }>(url, { method: 'POST', body: data ?? {} })
  }

  const post = async <T = any>(url: string, data?: any) => {
    const res = await request<R<T>>(url, {
      method: 'POST',
      body: data ?? {}
    })
    return res.data
  }

  const put = async <T = any>(url: string, data?: any) => {
    const res = await request<R<T>>(url, {
      method: 'PUT',
      body: data
    })
    return res.data
  }

  const del = async <T = any>(url: string, params?: Record<string, any>) => {
    const res = await request<R<T>>(url, { method: 'DELETE', query: params })
    return res.data
  }

  return { request, get, getPage, postPage, post, put, delete: del }
}
