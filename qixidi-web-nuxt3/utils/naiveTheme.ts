import { darkTheme, type GlobalThemeOverrides } from 'naive-ui'
import { readonly, ref } from 'vue'

/**
 * Naive UI 主题配置的唯一来源：app.vue 的 <n-config-provider> 和组件树之外（接口报错的 discrete message）共用，
 * 保证两处配色、圆角、字体一致
 */

// 品牌墨水蓝：浅色 / 深色主题各一套（与门户 CSS 变量 --color-primary 系列同源）
const primaryColors = {
  light: {
    primaryColor: '#3D5A80',
    primaryColorHover: '#4A6B94',
    primaryColorPressed: '#2C4A66',
    primaryColorSuppl: '#4A6B94'
  },
  dark: {
    primaryColor: '#5D8AA8',
    primaryColorHover: '#7BA3C1',
    primaryColorPressed: '#4A6B94',
    primaryColorSuppl: '#6B95B5'
  }
}

export const getNaiveThemeOverrides = (isDark: boolean): GlobalThemeOverrides => ({
  common: {
    // Naive 组件默认用自带的 v-sans 字体栈，不继承 body；指回 --font-body 才与全站默认字体一致
    fontFamily: 'var(--font-body)',
    ...(isDark ? primaryColors.dark : primaryColors.light),
    borderRadius: '4px',
    borderRadiusSmall: '3px'
  },
  Button: {
    borderRadiusMedium: '4px',
    borderRadiusSmall: '4px',
    borderRadiusLarge: '6px'
  },
  Input: {
    borderRadius: '4px'
  },
  Card: {
    borderRadius: '6px'
  }
})

export const getNaiveTheme = (isDark: boolean) => (isDark ? darkTheme : null)

// ---- <html> 上的 dark 类（@nuxtjs/color-mode 维护）的响应式镜像 ----
// 给拿不到 useColorMode() 的地方用：在事件处理函数里创建的 composable 没有 Nuxt 上下文
const htmlDark = ref(false)
let darkObserverAttached = false

export const useHtmlDark = () => {
  if (import.meta.client && !darkObserverAttached) {
    darkObserverAttached = true
    const root = document.documentElement
    const sync = () => {
      htmlDark.value = root.classList.contains('dark')
    }
    sync()
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] })
  }
  return readonly(htmlDark)
}
