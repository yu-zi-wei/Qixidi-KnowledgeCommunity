<template>
  <aside class="sidebar-scrollable">
    <!-- 站点数据 -->
    <div v-if="siteStatsData" class="sidebar-card" style="--delay: 1">
      <div class="card-header">
        <svg class="fixed-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <path d="M3 9h18"/>
          <path d="M9 21V9"/>
        </svg>
        <span>站点数据</span>
      </div>
      <div class="stats-grid">
        <!-- 可点击跳转的卡片带右上角 ↗ 角标（stat-link-mark）；不能点的卡片不加、也不做悬停反应 -->
        <NuxtLink to="/users" class="stat-cell stat-link" style="--accent: #3b82f6">
          <ArrowUpRight class="stat-link-mark" />
          <span class="stat-num">{{ siteStatsData.userCount }}</span>
          <span class="stat-label">用户</span>
        </NuxtLink>
        <div class="stat-cell" style="--accent: #8b5cf6">
          <span class="stat-num">{{ siteStatsData.articleCount }}</span>
          <span class="stat-label">文章</span>
        </div>
        <NuxtLink to="/time-notes" class="stat-cell stat-link" style="--accent: #f59e0b">
          <ArrowUpRight class="stat-link-mark" />
          <span class="stat-num">{{ siteStatsData.timeNotesCount }}</span>
          <span class="stat-label">小记</span>
        </NuxtLink>
        <NuxtLink to="/reading-essays" class="stat-cell stat-link" style="--accent: #10b981">
          <ArrowUpRight class="stat-link-mark" />
          <span class="stat-num">{{ siteStatsData.dictumCount }}</span>
          <span class="stat-label">随笔</span>
        </NuxtLink>
        <NuxtLink to="/label" class="stat-cell stat-link" style="--accent: #ec4899">
          <ArrowUpRight class="stat-link-mark" />
          <span class="stat-num">{{ siteStatsData.labelCount }}</span>
          <span class="stat-label">标签</span>
        </NuxtLink>
        <div class="stat-cell" style="--accent: #06b6d4">
          <span class="stat-num">{{ siteStatsData.specialCount }}</span>
          <span class="stat-label">专栏</span>
        </div>
      </div>
    </div>

    <!-- 热门文章 -->
    <div class="sidebar-card" style="--delay: 2">
      <div class="card-header">
        <svg class="fixed-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
        </svg>
        <span>热门文章</span>
        <button class="refresh-btn" title="换一批" @click="handleRefresh">
          <svg class="fixed-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 2v6h-6"/>
            <path d="M3 12a9 9 0 0 1 15-6.7L21 8"/>
            <path d="M3 22v-6h6"/>
            <path d="M21 12a9 9 0 0 1-15 6.7L3 16"/>
          </svg>
        </button>
      </div>
      <ol v-if="recommendList.length > 0" class="rank-list">
        <li v-for="(article, i) in recommendList" :key="article.id" class="rank-item">
          <span class="rank-num" :class="`top-${i + 1}`">{{ i + 1 }}</span>
          <NuxtLink :to="`/articles/${article.id}`" class="rank-title">
            {{ article.articleTitle }}
          </NuxtLink>
        </li>
      </ol>
      <p v-else class="sidebar-empty">暂无热门文章</p>
    </div>

    <!-- 站点信息 -->
    <div class="sidebar-card site-info-card" style="--delay: 3">
      <!-- 品牌 -->
      <div class="site-header">
        <span class="brand-slogan">在文字里，找到栖身之所</span>
        <div v-if="runningDays > 0" class="running-badge">
          已运行 {{ runningYears }}年{{ runningMonths }}月{{ runningRemainDays }}天
        </div>
      </div>

      <!-- 开源地址 -->
      <div class="opensource-row">
        <span class="opensource-label">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>
          </svg>
          开源项目
        </span>
        <a href="https://gitee.com/yu-zi-wei/qixidi" target="_blank" rel="noopener" class="ext-link">Gitee</a>
        <a href="https://github.com/yu-zi-wei/Qixidi-KnowledgeCommunity" target="_blank" rel="noopener" class="ext-link">GitHub</a>
      </div>

      <!-- 反馈邮箱 -->
      <a v-if="siteInfoData?.mailbox" :href="`mailto:${siteInfoData.mailbox}`" class="opensource-link">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="2" y="4" width="20" height="16" rx="2"/>
          <path d="M22 4L12 13 2 4"/>
        </svg>
        <span>{{ siteInfoData.mailbox }}</span>
      </a>

      <!-- 备案信息 -->
      <div v-if="siteInfoData?.filings || siteInfoData?.securityFilings" class="site-filings">
        <a v-if="siteInfoData.filings" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener" class="filing-link">
          {{ siteInfoData.filings }}
        </a>
        <span v-if="siteInfoData.securityFilings" class="filing-text">
          {{ siteInfoData.securityFilings }}
        </span>
      </div>

      <!-- 版权信息 -->
      <div class="footer-meta">
        <span>© {{ year }} 栖息地</span>
        <a href="/rss.xml" target="_blank" class="rss-link" title="RSS 订阅">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/></svg>
          RSS
        </a>
        <!-- 当前版本入口（右下角，点击进版本迭代页；数据来自 /api/changelog 的 Gitee 代理） -->
        <NuxtLink v-if="currentVersion" to="/changelog" class="rss-link version-link" title="版本迭代">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9"/><path d="M21 3 12 12"/><path d="M15 3h6v6"/></svg>
          {{ currentVersion }}
        </NuxtLink>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { ArrowUpRight } from '@vicons/tabler'
import type { ArticleInfo, SiteInfo, SiteStats, TableDataInfo } from '~/types'

const year = new Date().getFullYear()

// 侧边栏的几份数据都走 Nitro 的服务端接口（/data/*、/changelog-data）：服务端有缓存，SSR 不必每次都打后端。
// useRequestFetch 在 SSR 时是进程内直调（不绕网络），在浏览器里就是同源的 $fetch
const requestFetch = useRequestFetch()

// 在组件中获取数据（SSR 阶段失败时返回 null，避免阻塞渲染；客户端 onMounted 兜底刷新）
const { data: siteStatsData, refresh: refreshSiteStats } = await useAsyncData(
  'home-sidebar-stats',
  async () => {
    try {
      return await requestFetch<SiteStats | null>('/data/site-stats')
    } catch (e) {
      return null
    }
  },
  { default: () => null as any }
)

const { data: siteInfoData, refresh: refreshSiteInfo } = await useAsyncData(
  'home-sidebar-info',
  async () => {
    try {
      return await requestFetch<SiteInfo | null>('/data/site-info')
    } catch (e) {
      return null
    }
  },
  { default: () => null as any }
)

// 当前版本（Nitro /changelog-data 代理 Gitee 发行版，带 1h 内存缓存；SSR 失败返回 null 水合自动重取）
const { data: changelogData, refresh: refreshVersion } = await useAsyncData(
  'home-sidebar-version',
  async () => {
    try {
      const r = await requestFetch<{ current: string }>('/changelog-data')
      return r.current || null
    } catch (e) {
      return null
    }
  }
)

const currentVersion = computed(() => changelogData.value || '')

// 客户端兜底：SSR 拉取失败（Gitee 不可达且无缓存）时重试一次
onMounted(async () => {
  if (!changelogData.value) {
    await refreshVersion()
  }
})

const MAX_REFRESH_PAGE = 3
const recommendPage = ref(1)
const recommendTotal = ref(0)
const { data: recommendData, refresh: refreshRecommendData } = await useAsyncData(
  'home-sidebar-recommend',
  async () => {
    try {
      // 热门榜单：纯权重排序的公共接口，与用户亲密度无关（所有访客同一榜单）
      return await requestFetch<TableDataInfo<ArticleInfo>>('/data/hot-articles', {
        query: { page: recommendPage.value }
      })
    } catch (e) {
      return { total: 0, rows: [] }
    }
  },
  { default: () => ({ total: 0, rows: [] }) as any }
)
const recommendList = computed(() => recommendData.value?.rows || [])

// 记录总数，用于计算最大页数
watch(() => recommendData.value, (data) => {
  if (data?.total !== undefined) recommendTotal.value = data.total
}, { immediate: true })

// 客户端兜底：SSR 失败导致数据为空时，在客户端重新获取
onMounted(async () => {
  if (!siteStatsData.value) {
    await refreshSiteStats()
  }
  if (!siteInfoData.value) {
    await refreshSiteInfo()
  }
  if (!recommendData.value || recommendList.value.length === 0) {
    await refreshRecommendData()
  }
})

const handleRefresh = () => {
  const totalPages = Math.max(1, Math.ceil(recommendTotal.value / 10))
  const maxPage = Math.min(MAX_REFRESH_PAGE, totalPages)
  recommendPage.value = recommendPage.value >= maxPage ? 1 : recommendPage.value + 1
  refreshRecommendData()
}

const runningDays = computed(() => {
  if (!siteInfoData.value?.createTime) return 0
  const created = new Date(siteInfoData.value.createTime)
  const now = new Date()
  return Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24))
})

const runningYears = computed(() => {
  if (!siteInfoData.value?.createTime) return 0
  const created = new Date(siteInfoData.value.createTime)
  const now = new Date()
  let years = now.getFullYear() - created.getFullYear()
  if (now.getMonth() < created.getMonth() || (now.getMonth() === created.getMonth() && now.getDate() < created.getDate())) {
    years--
  }
  return Math.max(0, years)
})

const runningMonths = computed(() => {
  if (!siteInfoData.value?.createTime) return 0
  const created = new Date(siteInfoData.value.createTime)
  const now = new Date()
  let months = now.getMonth() - created.getMonth()
  if (now.getDate() < created.getDate()) months--
  if (months < 0) months += 12
  return months
})

const runningRemainDays = computed(() => {
  if (!siteInfoData.value?.createTime) return 0
  const created = new Date(siteInfoData.value.createTime)
  const now = new Date()
  // 计算去掉年月后剩余的天数
  let year = created.getFullYear()
  let month = created.getMonth()
  month += runningMonths.value
  year += runningYears.value + Math.floor(month / 12)
  month = month % 12
  const afterYM = new Date(year, month, created.getDate())
  if (afterYM > now) {
    month -= 1
    if (month < 0) { month += 12; year -= 1 }
    afterYM.setFullYear(year, month, created.getDate())
  }
  const diff = Math.floor((now.getTime() - afterYM.getTime()) / (1000 * 60 * 60 * 24))
  return Math.max(0, diff)
})
</script>

<style scoped>
/* 卡片入场动画 - 与文章列表协调 */
@keyframes sidebar-card-in {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 滚动容器：透明不铺底色，与文章列表同语言——层次靠排版与小面积点缀 */
.sidebar-scrollable {
  display: flex;
  flex-direction: column;
  height: 100%;
  max-height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: none;
  -ms-overflow-style: none;
  padding-right: 4px;
}

.sidebar-scrollable::-webkit-scrollbar {
  display: none;
}

/* 区块样式：纸页内的栏目，细分隔线分隔（分隔线用 --color-border） */
.sidebar-card {
  padding: 18px 0 20px;
  border-bottom: 1px solid var(--color-border);
  animation: sidebar-card-in 0.35s cubic-bezier(0.16, 1, 0.3, 1) calc(var(--delay, 0) * 0.04s) forwards;
  opacity: 0;
}

.sidebar-card:last-child {
  border-bottom: none;
}

/* 卡片标题 */
.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-ink);
  margin-bottom: 14px;
}

.fixed-icon {
  flex-shrink: 0;
  color: var(--color-primary);
  stroke-width: 2;
}

.refresh-btn {
  margin-left: auto;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: rgba(0, 0, 0, 0.03);
  color: var(--color-ink-muted);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

:root.dark .refresh-btn {
  background: rgba(255, 255, 255, 0.05);
}

.refresh-btn:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

/* 站点数据网格 */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.stat-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 6px;
  background: color-mix(in srgb, var(--accent) 8%, transparent);
  border-radius: 8px;
  transition: all 0.2s;
  position: relative;
}

:root.dark .stat-cell {
  background: color-mix(in srgb, var(--accent) 10%, transparent);
}

/* 悬停加深只给可点击的卡片：不能点的卡片没有跳转，不该有悬停反应 */
.stat-link:hover {
  background: color-mix(in srgb, var(--accent) 14%, transparent);
}

.stat-link {
  text-decoration: none;
  cursor: pointer;
}

/* ↗ 角标：贴在卡片右上角，颜色跟随卡片底色；平时半透明，悬停时提亮并向外轻移 */
.stat-link-mark {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 12px;
  height: 12px;
  color: var(--accent);
  opacity: 0.5;
  transition: opacity var(--transition-fast), transform var(--transition-fast);
}

.stat-link:hover .stat-link-mark {
  opacity: 1;
  transform: translate(1px, -1px);
}

.stat-num {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-ink);
  letter-spacing: -0.02em;
}

.stat-label {
  font-size: 12px;
  color: var(--color-ink-muted);
}

/* 热门文章列表 */
.rank-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rank-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 8px;
  margin: 0 -8px;
  border-radius: 8px;
  transition: all 0.2s;
}

.rank-item:hover {
  background: rgba(0, 0, 0, 0.03);
}

:root.dark .rank-item:hover {
  background: rgba(255, 255, 255, 0.03);
}

.rank-num {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.04);
  color: var(--color-ink-muted);
}

:root.dark .rank-num {
  background: rgba(255, 255, 255, 0.06);
}

.rank-num.top-1 {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
}

:root.dark .rank-num.top-1 {
  background: rgba(239, 68, 68, 0.15);
}

.rank-num.top-2 {
  background: rgba(245, 158, 11, 0.1);
  color: #f59e0b;
}

:root.dark .rank-num.top-2 {
  background: rgba(245, 158, 11, 0.15);
}

.rank-num.top-3 {
  background: rgba(16, 185, 129, 0.1);
  color: #10b981;
}

:root.dark .rank-num.top-3 {
  background: rgba(16, 185, 129, 0.15);
}

.rank-title {
  flex: 1;
  font-size: 14px;
  line-height: 1.5;
  color: var(--color-ink-light);
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.2s;
}

.rank-title:hover {
  color: var(--color-primary);
}

.sidebar-empty {
  text-align: center;
  font-size: 13px;
  color: var(--color-ink-faint);
  margin: 12px 0 0;
  padding: 16px 0;
}

/* 站点信息区块（末尾区块，无分隔线） */
.site-info-card {
  padding-top: 16px;
}

/* 品牌头部 */
.site-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.brand-slogan {
  font-family: var(--font-logo);
  font-weight: 300;
  font-size: 14px;
  color: var(--color-ink-light);
}

.running-badge {
  font-size: 11px;
  color: var(--color-primary);
  background: var(--color-primary-light);
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 500;
  flex-shrink: 0;
  white-space: nowrap;
}

/* 开源链接行 */
.opensource-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  margin-top: 12px;
}

.opensource-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--color-ink-light);
  flex-shrink: 0;
}

.opensource-label svg {
  flex-shrink: 0;
  opacity: 0.6;
  color: var(--color-primary);
}

.ext-link {
  font-size: 12px;
  color: var(--color-primary);
  text-decoration: none;
  font-weight: 500;
  transition: opacity 0.2s;
}

.ext-link:hover {
  opacity: 0.8;
  text-decoration: underline;
}

/* 开源链接（邮箱复用） */
.opensource-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--color-ink-light);
  font-size: 12px;
  text-decoration: none;
  transition: color 0.2s;
  margin-top: 10px;
}

.opensource-link:hover {
  color: var(--color-primary);
}

.opensource-link svg {
  flex-shrink: 0;
  opacity: 0.6;
}

.opensource-link:hover svg {
  opacity: 1;
}

/* 备案信息 */
.site-filings {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.filing-link,
.filing-text {
  font-size: 11px;
  color: var(--color-ink-muted);
  text-decoration: none;
  line-height: 1.8;
  transition: color 0.2s;
}

.filing-link:hover {
  color: var(--color-primary);
}

/* 版权信息 */
.footer-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  font-size: 11px;
  color: var(--color-ink-faint);
}

:root.dark .footer-meta {
  border-top-color: rgba(255, 255, 255, 0.06);
}

.rss-link {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--color-ink-faint);
  text-decoration: none;
  transition: color var(--transition-fast);
}

.rss-link:hover {
  color: var(--color-primary);
}

/* 当前版本入口：footer 行内推到最右（右下角） */
.version-link {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
</style>
