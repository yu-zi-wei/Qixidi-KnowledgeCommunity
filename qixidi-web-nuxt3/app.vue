<template>
  <n-config-provider :theme="naiveTheme" :theme-overrides="themeOverrides" :locale="zhCN" :date-locale="dateZhCN">
    <n-message-provider>
      <n-dialog-provider>
        <n-notification-provider>
          <NuxtLayout>
            <NuxtPage />
          </NuxtLayout>

          <!-- 全局登录对话框 -->
          <AuthDialog />
          <!-- 全局随笔抽屉 -->
          <ReadingEssaysEssayDrawerGlobal />
        </n-notification-provider>
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>

<script setup lang="ts">
import { darkTheme, zhCN, dateZhCN, type GlobalThemeOverrides } from 'naive-ui'

const colorMode = useColorMode()

const naiveTheme = computed(() =>
  colorMode.value === 'dark' ? darkTheme : null
)

// 使用官方推荐的方式配置主题变量
const themeOverrides = computed<GlobalThemeOverrides>(() => ({
  common: {
    // Naive 组件默认用自带的 v-sans 字体栈，不继承 body；指回 --font-body 才与全站默认字体一致
    fontFamily: 'var(--font-body)',
    primaryColor: colorMode.value === 'dark' ? '#5D8AA8' : '#3D5A80',
    primaryColorHover: colorMode.value === 'dark' ? '#7BA3C1' : '#4A6B94',
    primaryColorPressed: colorMode.value === 'dark' ? '#4A6B94' : '#2C4A66',
    primaryColorSuppl: colorMode.value === 'dark' ? '#6B95B5' : '#4A6B94',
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
}))
</script>
