<template>
  <n-config-provider :theme="naiveTheme" :theme-overrides="themeOverrides" :locale="zhCN" :date-locale="dateZhCN">
    <n-message-provider>
      <n-dialog-provider>
        <NuxtLayout>
          <NuxtPage />
        </NuxtLayout>

        <!-- 全局登录对话框 -->
        <AuthDialog />
        <!-- 全局随笔抽屉 -->
        <ReadingEssaysEssayDrawerGlobal />
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>

<script setup lang="ts">
import { zhCN, dateZhCN } from 'naive-ui'
import { getNaiveTheme, getNaiveThemeOverrides } from '~/utils/naiveTheme'
import { SITE_DESCRIPTION, getSiteUrl, useSeo } from '~/composables/useSeo'

const colorMode = useColorMode()
const isDark = computed(() => colorMode.value === 'dark')

// 主题配置的唯一来源在 utils/naiveTheme.ts（接口报错的独立提示也走它，明暗主题一致）
const naiveTheme = computed(() => getNaiveTheme(isDark.value))
const themeOverrides = computed(() => getNaiveThemeOverrides(isDark.value))

// 全站 SEO 兜底：规范链接、描述、站点名、默认分享图、robots、站点结构化数据。
// 各页面再用 useSeo 写自己的标题、描述、分享图；后台 / 写作等页面按路径自动 noindex
const siteName = String(useRuntimeConfig().public.siteName || '栖息地')
useSeo({
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: siteName,
    url: getSiteUrl(),
    description: SITE_DESCRIPTION
  }
})
</script>
