<template>
  <div class="admin-dashboard">
    <!-- 统计卡片：圆角色卡（图标在左、数字与标签在右），每张一套渐变配色，色块向卡面晕开一圈同色柔光 -->
    <section class="stats-grid">
      <div v-for="stat in stats" :key="stat.key" class="stat-cell" :class="`theme-${stat.theme}`">
        <div class="stat-icon">
          <n-icon :component="stat.icon" />
        </div>
        <div class="stat-content">
          <div class="stat-value">{{ statValue(stat) }}</div>
          <div class="stat-label">{{ stat.label }}</div>
        </div>
      </div>
    </section>

    <!-- 快捷创作入口 -->
    <section class="quick-actions">
      <button class="quick-action-btn" @click="navigateTo('/write/article')">
        <n-icon size="18"><Edit /></n-icon>
        <span>写文章</span>
      </button>
      <button class="quick-action-btn" @click="openEssayDrawer">
        <n-icon size="18"><Notebook /></n-icon>
        <span>记随笔</span>
      </button>
      <button class="quick-action-btn" @click="navigateTo('/write/note')">
        <n-icon size="18"><Clock /></n-icon>
        <span>时光小记</span>
      </button>
    </section>

    <!-- 投稿贡献图 -->
    <section class="submission-section">
      <div class="section-header">
        <h3 class="section-title">投稿贡献</h3>
        <div class="submission-tabs">
          <button class="submission-tab" :class="{ active: submissionType === 'all' }" @click="submissionType = 'all'">全部</button>
          <button class="submission-tab" :class="{ active: submissionType === 'article' }" @click="submissionType = 'article'">文章</button>
          <button class="submission-tab" :class="{ active: submissionType === 'note' }" @click="submissionType = 'note'">小记</button>
        </div>
      </div>
      <div class="chart-wrapper">
        <SubmissionChart :census-type="submissionType" :profile="submissionData || {}" />
      </div>
    </section>

    <!-- 近30天数据趋势 -->
    <section class="trend-section">
      <div class="section-header">
        <h3 class="section-title">数据趋势（近30天）</h3>
      </div>
      <div class="trend-grid">
        <AdminTrendChart
          title="内容浏览"
          :dates="trendDates"
          :series="[{ name: '浏览量', values: browseValues }]"
        />
        <AdminTrendChart
          title="互动"
          :dates="trendDates"
          :series="[{ name: '获赞', values: fabulousValues }, { name: '评论', values: commentValues }]"
        />
      </div>
    </section>

    <!-- 内容表现 TOP5 -->
    <AdminTopArticles />

    <!-- 最新互动 + 最近编辑 -->
    <section class="insight-section">
      <AdminRecentActivity />
      <AdminRecentArticles />
    </section>
  </div>
</template>

<script setup lang="ts">
import { FileText, Layout, Bookmark, Users, MessageCircle, Disc, Notebook, Clock, Heart, Edit, Eye } from '@vicons/tabler'
import type { Component } from 'vue'
import type { CensusTrendItem, SubmissionCensusType } from '~/types'

definePageMeta({ layout: 'admin', middleware: 'creator' })

const censusApi = useUserCensusApi()

const openEssayDrawer = () => {
  const essayDrawerStore = useEssayDrawerStore()
  essayDrawerStore.open()
}

// 获取统计数据（实时查询，无需传时间）
const { data: censusData } = await useAsyncData(
  'admin-census',
  () => censusApi.getUserCensusCount()
)

// 获取投稿记录
const { data: submissionData } = await useAsyncData(
  'admin-submission',
  () => censusApi.getUserSubmission()
)

// 投稿贡献图统计口径：全部 / 文章 / 小记
const submissionType = ref<SubmissionCensusType>('all')

// ==================== 统计卡片 ====================
// theme 对应样式里的 .theme-* 配色（图标块渐变 + 卡片底色 / 边框），值取 censusData 同名字段
type StatTheme = 'article' | 'column' | 'collection' | 'follow' | 'comment' | 'album' | 'essay' | 'notes' | 'fabulous' | 'view'

interface StatDef {
  key: string
  label: string
  icon: Component
  theme: StatTheme
  format?: (v: number | undefined) => string
}

// 数量过万缩写显示（w）
const formatWan = (v: number | undefined) => {
  const n = v || 0
  return n >= 10000 ? `${(n / 10000).toFixed(1)}w` : String(n)
}

const stats: StatDef[] = [
  { key: 'articleCount', label: '文章', icon: FileText, theme: 'article' },
  { key: 'specialColumnCount', label: '专栏', icon: Layout, theme: 'column' },
  { key: 'collectionCount', label: '收藏夹', icon: Bookmark, theme: 'collection' },
  { key: 'followCount', label: '关注', icon: Users, theme: 'follow' },
  { key: 'commentCount', label: '评论', icon: MessageCircle, theme: 'comment' },
  { key: 'albumCount', label: '专辑', icon: Disc, theme: 'album' },
  { key: 'dictumCount', label: '随笔', icon: Notebook, theme: 'essay' },
  { key: 'timeNotesCount', label: '时光小记', icon: Clock, theme: 'notes' },
  { key: 'fansFabulousCount', label: '获赞', icon: Heart, theme: 'fabulous' },
  { key: 'viewCount', label: '总浏览', icon: Eye, theme: 'view', format: formatWan }
]

const statValue = (stat: StatDef) => {
  const value = (censusData.value as Record<string, number | undefined> | null)?.[stat.key]
  return stat.format ? stat.format(value) : String(value || 0)
}

// ==================== 近 30 天趋势 ====================
// 获取近30天趋势数据
const { data: browseTrendData } = await useAsyncData(
  'admin-browse-trend',
  () => censusApi.getBrowseTrend().catch(() => [] as CensusTrendItem[])
)

const { data: interactTrendData } = await useAsyncData(
  'admin-interact-trend',
  () => censusApi.getInteractTrend().catch(() => [] as CensusTrendItem[])
)

// 生成最近 30 天的日期轴（含今天，YYYY-MM-DD）
const trendDates = Array.from({ length: 30 }, (_, i) => {
  const d = new Date()
  d.setDate(d.getDate() - (29 - i))
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
})

// 趋势数据 → 按序列名过滤的 日期→数量 映射
const toDailyMap = (items: CensusTrendItem[] | null, seriesName?: string): Record<string, number> => {
  const map: Record<string, number> = {}
  for (const item of items || []) {
    if (seriesName && item.title !== seriesName) continue
    map[item.dateTimes] = (map[item.dateTimes] || 0) + item.censusSum
  }
  return map
}

const toAlignedValues = (map: Record<string, number>) => trendDates.map(d => map[d] || 0)

const browseValues = computed(() => toAlignedValues(toDailyMap(browseTrendData.value)))
const fabulousValues = computed(() => toAlignedValues(toDailyMap(interactTrendData.value, 'fabulous')))
const commentValues = computed(() => toAlignedValues(toDailyMap(interactTrendData.value, 'comment')))
</script>

<style scoped>
.admin-dashboard {
  display: flex;
  flex-direction: column;
  /* 整页一张白纸：分区不铺面板底不出投影，靠顶部 hairline 分隔（与门户「一张纸」版面同语言） */
  gap: var(--space-5);
}

/* ==================== 统计卡片 ==================== */
.stats-grid {
  /* 数据卡局部造型值（仅本页使用，不提升为全局 token；窄屏在下方媒体查询里整体改小） */
  --stat-pad-x: var(--space-4);
  --stat-card-radius: 14px;
  --stat-icon-size: 48px;
  --stat-icon-radius: 15px;
  --stat-glyph-size: 22px;
  /* 数值字号介于 --text-2xl(23px) 与 --text-3xl(29px) 之间：五列时数值可用宽约 75px，
     最坏情况「100.5w」在 26px 下占约 70px，再大就放不下 */
  --stat-value-size: 26px;

  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: var(--space-4);
}

/* 圆角数据卡（图标在左、数字与标签在右）：只有灰色底，不出边框也不出投影（投影只给图标块），hover 墨染。
   彩色只出现在图标块的渐变上（.theme-* 的 --c1 / --c2）及它向卡面晕开的柔光（::before），卡片本身不着色 */
.stat-cell {
  position: relative;
  /* 晕光裁在圆角卡内；isolation 让 ::before 的负 z-index 只相对本卡——压在卡底之上、内容之下 */
  overflow: hidden;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-5) var(--stat-pad-x);
  background: var(--color-surface);
  border-radius: var(--stat-card-radius);
  transition: background-color var(--transition-base);
}

/* 晕光：以色块为圆心晕开一圈同色柔光，让色块与灰卡产生关系 */
.stat-cell::before {
  content: '';
  position: absolute;
  z-index: -1;
  /* 横向居中于色块：晕光比色块每侧宽 6px */
  left: calc(var(--stat-pad-x) - 6px);
  top: 50%;
  width: calc(var(--stat-icon-size) + 12px);
  height: calc(var(--stat-icon-size) + 12px);
  transform: translateY(-50%);
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, var(--c1), var(--c2));
  opacity: 0.3;
  filter: blur(18px);
  pointer-events: none;
}

/* 十套渐变配色（沿用改版前的图标渐变色） */
.stat-cell.theme-article {
  --c1: #667eea;
  --c2: #764ba2;
}

.stat-cell.theme-column {
  --c1: #f093fb;
  --c2: #f5576c;
}

.stat-cell.theme-collection {
  --c1: #4facfe;
  --c2: #00f2fe;
}

.stat-cell.theme-follow {
  --c1: #43e97b;
  --c2: #38f9d7;
}

.stat-cell.theme-comment {
  --c1: #fa709a;
  --c2: #fee140;
}

.stat-cell.theme-album {
  --c1: #a18cd1;
  --c2: #fbc2eb;
}

.stat-cell.theme-essay {
  --c1: #ffecd2;
  --c2: #fcb69f;
}

.stat-cell.theme-notes {
  --c1: #89f7fe;
  --c2: #66a6ff;
}

.stat-cell.theme-fabulous {
  --c1: #ff6b6b;
  --c2: #ee5a24;
}

.stat-cell.theme-view {
  --c1: #43e97b;
  --c2: #38f9d7;
}

/* hover 墨染 */
.stat-cell:hover {
  background: color-mix(in srgb, var(--color-ink) 3%, var(--color-surface));
}

.stat-icon {
  width: var(--stat-icon-size);
  height: var(--stat-icon-size);
  border-radius: var(--stat-icon-radius);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #fff;
  background: linear-gradient(135deg, var(--c1) 0%, var(--c2) 100%);
  /* 体积感：顶部 1px 高光 + 右下淡影（渐变浅色一端托住白图标）；下方换成同色柔影——
     中性灰影压在饱和色块下会显脏。色块不随主题变（渐变、白图标均为固定色），黑白半透明同理 */
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.28),
    inset -5px -5px 10px -5px rgba(0, 0, 0, 0.14),
    0 5px 10px -6px color-mix(in srgb, var(--c2) 85%, transparent);
}

/* n-icon 外壳与 svg 同为 1em，由 font-size 统一驱动：外壳若仍是继承的 17px 而装 22px 的 svg，
   svg 会从外壳左上角溢出，图标在色块里偏右下 2.5px */
.stat-icon :deep(.n-icon) {
  font-size: var(--stat-glyph-size);
}

.stat-icon :deep(svg) {
  width: 1em;
  height: 1em;
  /* 浅色渐变端（黄/青/薄荷）上的白描边图标靠这层细影才立得住 */
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.18));
}

/* 随笔是浅桃色渐变，白色图标压不住，用深灰（沿用旧版） */
.stat-cell.theme-essay .stat-icon {
  color: #666;
}

.stat-content {
  min-width: 0;
}

/* 数字用衬线体做视觉锚点（与门户排行序号、用户统计同源），粗体压得住卡片 */
.stat-value {
  font-family: var(--font-display);
  font-size: var(--stat-value-size);
  font-weight: 700;
  color: var(--color-ink);
  /* 行高收紧：数值行 + 标签行合计不超过图标块高度（48px），文字块上下沿与色块对齐 */
  line-height: 1.1;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
}

.stat-label {
  font-size: var(--text-xs);
  font-weight: 500;
  line-height: var(--leading-tight);
  letter-spacing: 0.02em;
  color: var(--color-ink-light);
  margin-top: 1px;
}

/* ==================== 快捷创作入口 ==================== */
.quick-actions {
  display: flex;
  gap: var(--space-3);
  flex-wrap: wrap;
}

/* 普通描边按钮（控件，不是色块卡片） */
.quick-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 20px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-ink-light);
  font-size: var(--text-sm);
  font-family: var(--font-body);
  cursor: pointer;
  transition: all var(--transition-base);
}

.quick-action-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

/* ==================== 分区（透明 + 顶部 hairline） ==================== */
.submission-section,
.trend-section {
  padding-top: var(--space-5);
  border-top: 1px solid var(--color-border-light);
}

/* 最新互动 + 最近编辑双栏：minmax(0,1fr) 等宽且允许收缩到内容省略，否则子项 min-width:auto 会互相挤压 */
.insight-section {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-5);
}

.section-header {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
}

.section-title {
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-ink);
  margin: 0;
}

.submission-tabs {
  display: flex;
  gap: 4px;
  margin-left: auto;
}

.submission-tab {
  padding: 2px 10px;
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  background: none;
  border: none;
  border-radius: var(--radius-full);
  cursor: pointer;
  font-family: var(--font-body);
  transition: all var(--transition-fast);
}

.submission-tab:hover {
  color: var(--color-ink);
  background: color-mix(in srgb, var(--color-ink) 4%, transparent);
}

.submission-tab.active {
  color: var(--color-primary);
  background: var(--color-primary-light);
  font-weight: 500;
}

.chart-wrapper {
  width: 100%;
}

.trend-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 32px;
}

/* ==================== 响应式 ==================== */
@media (max-width: 1200px) {
  .stats-grid {
    grid-template-columns: repeat(4, 1fr);
  }

  .trend-grid {
    grid-template-columns: 1fr;
    gap: 24px;
  }
}

@media (max-width: 768px) {
  /* 窄屏侧栏仍占 200px，内容区很窄：按可用宽度自动排列（手机一列），固定两列会被裁切 */
  .stats-grid {
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    gap: var(--space-3);
    --stat-pad-x: var(--space-3);
    --stat-icon-size: 36px;
    --stat-glyph-size: 18px;
  }

  .insight-section {
    grid-template-columns: 1fr;
  }

  .trend-grid {
    gap: 20px;
  }

  .quick-action-btn {
    flex: 1;
    justify-content: center;
  }

  .stat-cell {
    padding: 14px var(--stat-pad-x);
  }

  /* 窄屏卡片很窄：数字同步缩小，避免挤出卡片（图标块、图标、晕光随上方变量一起缩小） */
  .stat-value {
    font-size: var(--text-xl);
  }
}
</style>
