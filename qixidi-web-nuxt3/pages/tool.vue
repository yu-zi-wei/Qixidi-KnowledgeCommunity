<template>
  <div class="tool-page">
    <!-- 页头：标题 + 工具数（样式走全局 .bm-page-header，与标签页共用） -->
    <header class="bm-page-header">
      <h1 class="bm-page-title">工具箱</h1>
      <span v-if="tools.length" class="bm-page-count">共 {{ tools.length }} 个</span>
    </header>

    <!-- 横向分类菜单 -->
    <nav ref="tabBarRef" class="tool-tab-bar" :class="{ 'is-sticky': isSticky }">
      <div v-if="pendingCategories" class="tool-tab-loading">
        <n-spin size="small" />
      </div>
      <template v-else>
        <button
          v-for="cat in categories"
          :key="cat.id"
          class="bm-tab"
          :class="{ active: activeCategoryId === cat.id }"
          @click="selectCategory(cat.id)"
        >
          {{ cat.toolName }}
        </button>
      </template>
    </nav>

    <!-- 工具列表 -->
    <div class="tool-content">
      <div v-if="loadingTools" class="tool-loading">
        <n-spin size="large" />
      </div>
      <div v-else-if="!tools.length" class="tool-empty">
        <CommonEmptyState description="暂无工具" />
      </div>
      <div v-else class="tool-grid">
        <a
          v-for="tool in tools"
          :key="tool.id"
          :href="tool.toolUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="bm-card tool-card"
        >
          <span class="tool-card-icon" :class="{ 'is-placeholder': !tool.icon || iconErrors.has(tool.id) }">
            <img
              v-if="tool.icon && !iconErrors.has(tool.id)"
              :src="tool.icon"
              :alt="tool.toolName"
              loading="lazy"
              @error="iconErrors.add(tool.id)"
            />
            <n-icon v-else size="20"><Tool /></n-icon>
          </span>
          <span class="tool-card-body">
            <span class="tool-card-name bm-card-name">{{ tool.toolName }}</span>
            <span class="tool-card-desc" v-if="tool.describe">{{ tool.describe }}</span>
          </span>
          <n-icon class="tool-card-link" size="14"><ExternalLink /></n-icon>
        </a>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Tool, ExternalLink } from '@vicons/tabler'

definePageMeta({ showTabBar: false })

useHead({
  bodyAttrs: {
    class: 'page-tool'
  }
})
useSeo({ title: '工具箱', description: '开发路上常用的工具与资源收藏。' })

const toolApi = useToolApi()

const tools = ref<any[]>([])
const loadingTools = ref(false)
const tabBarRef = ref<HTMLElement | null>(null)
const isSticky = ref(false)
// 外链图标加载失败的 id 集合（裂图兜底显示占位图标）
const iconErrors = reactive(new Set<number>())

// SSR 失败返回 null（勿 []，勿 default），水合后客户端自动重取
const { data: categoriesData, pending: pendingCategories } = await useAsyncData(
  'tool-categories',
  async () => {
    try {
      return await toolApi.getToolCategories()
    } catch {
      return null
    }
  }
)
const categories = computed(() => categoriesData.value || [])
const activeCategoryId = ref<number | null>(null)

const loadTools = async (parentId: number) => {
  loadingTools.value = true
  try {
    const res = await toolApi.getToolList(parentId)
    tools.value = res || []
  } finally {
    loadingTools.value = false
  }
}

const selectCategory = (id: number) => {
  if (activeCategoryId.value === id) return
  activeCategoryId.value = id
  loadTools(id)
}

// 分类数据到达后，默认选中第一个并加载工具
watch(categories, (cats) => {
  if (cats.length > 0 && activeCategoryId.value === null) {
    activeCategoryId.value = cats[0].id
    loadTools(cats[0].id)
  }
}, { immediate: true })

// 吸顶逻辑 - 与 ContentTabBar 一致
onMounted(() => {
  const checkSticky = () => {
    if (!tabBarRef.value) return
    const rect = tabBarRef.value.getBoundingClientRect()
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
.tool-page {
  display: flex;
  flex-direction: column;
  padding-top: 24px;
}

/* ===== 页头：样式走全局 .bm-page-header（main.css） ===== */

/* 横向分类菜单（tab 样式走全局 .bm-tab 书签语言） */
.tool-tab-bar {
  position: sticky;
  top: 66px;
  z-index: 40;
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: var(--space-2);
  padding: 10px 16px;
  margin-bottom: 16px;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  -ms-overflow-style: none;
  background: transparent;
  transition: background-color 0.3s ease, box-shadow 0.3s ease;
}

.tool-tab-bar::-webkit-scrollbar {
  display: none;
}

/* 分类页签的选中底色用胶囊形（与用户页、归档页、友链页的页签同款）；全局 .bm-tab 的小圆角留给其它页面 */
.tool-tab-bar .bm-tab {
  border-radius: var(--radius-full);
}

/* 吸顶贴合态：层级在导航之下——浅灰底条藏到导航圆角背后（与 ContentTabBar 同款，tuck 延伸见 main.css），
   导航的吸顶影落在本条顶部形成前后层次；本条只出底部投影与下沿圆角，不出边线 */
.tool-tab-bar.is-sticky {
  background: var(--color-surface);
  border-radius: 0 0 var(--radius-lg) var(--radius-lg);
  box-shadow: var(--shadow-nav-bar-tuck), var(--shadow-nav-bar-sticky);
}

/* 深色底上投影弱，保留底部细线出形 */
:root.dark .tool-tab-bar.is-sticky {
  border-bottom: 1px solid var(--color-border);
}

.tool-tab-loading {
  display: flex;
  align-items: center;
  padding: 4px 0;
}

/* 工具内容 */
.tool-content {
  min-width: 0;
}

.tool-loading,
.tool-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
}

/* 工具网格：两列收录卡片（卡片底走全局 .bm-card） */
.tool-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

/* 单个卡片：左右结构（图标在左，名称与描述在右），外链提示贴右端中轴 */
.tool-card {
  position: relative;
  gap: var(--space-4);
}

.tool-card-icon {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--color-ink) 4%, transparent);
  color: var(--color-ink-muted);
  flex-shrink: 0;
  overflow: hidden;
}

.tool-card-icon :deep(img) {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.tool-card-icon.is-placeholder {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.tool-card-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  /* 给右端的外链图标让位，标题省略号不压在图标下 */
  padding-right: var(--space-6);
}

.tool-card-name {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-ink);
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-card-desc {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  margin: 0;
  line-height: var(--leading-relaxed);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* 外链角标：贴在卡片右端中轴上，默认隐淡，卡片 hover 时墨蓝浮现 */
.tool-card-link {
  position: absolute;
  top: 50%;
  right: var(--space-4);
  transform: translateY(-50%);
  color: var(--color-ink-faint);
  flex-shrink: 0;
  transition: color var(--transition-fast);
}

.tool-card:hover .tool-card-link {
  color: var(--color-primary);
}

/* 移动端 */
@media (max-width: 768px) {
  .tool-tab-bar {
    position: fixed;
    top: 56px;
    left: 0;
    right: 0;
    z-index: 90;
    flex-wrap: wrap;
    padding: 10px 16px;
    margin-bottom: 0;
    /* 始终 fixed、始终贴在通栏导航下方：同为浅灰底条（层级在导航之下），通栏无圆角不需要 tuck 延伸 */
    background: var(--color-surface);
    box-shadow: var(--shadow-nav-bar-sticky);
  }

  /* 通栏条不出下沿圆角（移动端恒为吸顶态，须压过上面 .is-sticky 的圆角） */
  .tool-tab-bar.is-sticky {
    border-radius: 0;
  }

  :root.dark .tool-tab-bar.is-sticky {
    border-bottom: 1px solid var(--color-border);
  }

  .tool-content {
    padding-top: 50px;
  }

  .tool-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
  }
}

@media (max-width: 480px) {
  .tool-grid {
    grid-template-columns: 1fr;
  }
}
</style>

<!-- 非 scoped：给父布局打补丁的规则（body.page-xxx），必须保持全局 -->
<style>
/* 只在窄屏生效：桌面端给内容区加这段上内边距，会把导航栏整体往下顶 */
@media (max-width: 768px) {
  body.page-tool .home-main {
    padding-top: 140px !important;
  }
}
</style>
