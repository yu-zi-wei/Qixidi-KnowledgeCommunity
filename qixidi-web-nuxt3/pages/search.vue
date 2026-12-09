<template>
  <div class="search-page">
    <!-- 二级菜单 -->
    <div ref="tabsRef" class="search-tabs" :class="{ 'is-sticky': isSticky }">
      <NuxtLink
        v-for="tab in tabs"
        :key="tab.value"
        :to="{ path: `/search/${tab.value}`, query: { q: keyword } }"
        class="search-tab-item"
        :class="{ active: activeTab === tab.value }"
      >
        {{ tab.label }}
      </NuxtLink>
    </div>

    <!-- 搜索结果区域 -->
    <div class="search-results">
      <NuxtPage />
    </div>
  </div>
</template>

<script setup lang="ts">
useHead({
  title: '搜索',
  bodyAttrs: {
    class: 'page-search'
  }
})

const tabs = [
  { value: 'article', label: '文章' },
  { value: 'notes', label: '小记' },
  { value: 'label', label: '标签' },
  { value: 'user', label: '用户' }
]

const route = useRoute()
const tabsRef = ref<HTMLElement | null>(null)
const isSticky = ref(false)

const keyword = computed(() => (route.query.q as string || '').trim())
const activeTab = computed(() => {
  const parts = route.path.split('/')
  return parts[2] || 'article'
})

onMounted(() => {
  const checkSticky = () => {
    if (!tabsRef.value) return
    const rect = tabsRef.value.getBoundingClientRect()
    isSticky.value = rect.top <= 66
  }

  checkSticky()
  window.addEventListener('scroll', checkSticky, { passive: true })

  onUnmounted(() => {
    window.removeEventListener('scroll', checkSticky)
  })
})
</script>

<style scoped>
.search-page {
  display: flex;
  flex-direction: column;
}

.search-tabs {
  position: sticky;
  top: 66px;
  z-index: 40;
  display: flex;
  gap: 4px;
  padding: 12px 24px;
  background: transparent;
  border-bottom: 1px solid var(--color-border-light);
  transition: all 0.3s ease;
}

/* 吸顶贴合态：层级在导航之下——浅灰底条藏到导航圆角背后（与 ContentTabBar 同款，tuck 延伸见 main.css），
   导航的吸顶影落在本条顶部形成前后层次；隐藏自身底边线 */
.search-tabs.is-sticky {
  background: var(--color-surface);
  border-bottom-color: transparent;
  border-radius: 0 0 var(--radius-lg) var(--radius-lg);
  box-shadow: var(--shadow-nav-bar-tuck), var(--shadow-nav-bar-sticky);
}

:root.dark .search-tabs.is-sticky {
  /* 深色底上投影弱：保留底部细线出形 + 原向下投影（tuck 延伸须一并带上） */
  border-bottom-color: var(--color-border);
  box-shadow: var(--shadow-nav-bar-tuck), 0 4px 20px rgba(0, 0, 0, 0.3);
}

/* 下划线页签：比全局 .bm-tab 再收一档（字号与 .bm-tab 同为 14px），整条更轻 */
.search-tab-item {
  padding: 5px 14px;
  text-decoration: none;
  font-size: 14px;
  color: var(--color-ink-muted);
  border-bottom: 2px solid transparent;
  transition: all var(--transition-fast);
}

.search-tab-item:hover {
  color: var(--color-ink);
}

.search-tab-item.active {
  color: var(--color-primary);
  font-weight: 600;
  border-bottom-color: var(--color-primary);
}

.search-results {
  padding: 20px 24px;
  min-height: 400px;
}

:deep(.search-loading),
:deep(.search-empty) {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
}

@media (max-width: 640px) {
  .search-tabs {
    position: fixed;
    top: 56px;
    left: 0;
    right: 0;
    width: 100%;
    padding: 12px 16px;
    z-index: 90;
    /* 通栏固定条：恒为贴在通栏导航下方——同为浅灰底条（层级在导航之下），通栏无圆角不需要 tuck 延伸 */
    background: var(--color-surface);
    border-bottom-color: transparent;
    box-shadow: var(--shadow-nav-bar-sticky);
  }

  /* 通栏条不出下沿圆角（须带 .is-sticky 压过上面的吸顶规则） */
  .search-tabs.is-sticky {
    border-radius: 0;
  }

  :root.dark .search-tabs {
    border-bottom-color: var(--color-border);
  }

  .search-results {
    padding: 16px;
    padding-top: 60px;
  }
}
</style>

<style scoped>

</style>

<!-- 非 scoped：给父布局打补丁的规则（body.page-xxx），必须保持全局 -->
<style>
/* 只在窄屏生效：桌面端给内容区加这段上内边距，会把导航栏整体往下顶 */
@media (max-width: 768px) {
  body.page-search .home-main {
    padding-top: 70px !important;
  }
}
</style>
