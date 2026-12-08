<template>
  <div class="admin-dashboard">
    <!-- 统计卡片：圆角色卡（图标在左、数字与标签在右），每张一套主题色：白纸片图标块（彩色图标）+ 向卡面晕开一圈同色柔光 -->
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

    <!-- 快捷创作入口（位于投稿贡献与数据趋势之间）：三栏并排、竖细线分栏；图形与颜色沿用上方数据块的对应项 -->
    <section class="quick-actions">
      <div class="section-header">
        <h3 class="section-title">快捷创作</h3>
      </div>
      <div class="quick-grid">
        <button
          v-for="entry in quickEntries"
          :key="entry.title"
          class="quick-entry"
          :class="`theme-${entry.theme}`"
          @click="entry.action"
        >
          <n-icon :component="entry.icon" class="quick-entry-icon" />
          <span class="quick-entry-text">
            <span class="quick-entry-title">{{ entry.title }}</span>
            <span class="quick-entry-desc">{{ entry.desc }}</span>
          </span>
          <n-icon :component="ArrowRight" class="quick-entry-arrow" />
        </button>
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
          :series="[{ name: '浏览量', values: browseValues, color: 'var(--series-view)' }]"
        />
        <AdminTrendChart
          title="互动"
          :dates="trendDates"
          :series="[
            { name: '获赞', values: fabulousValues, color: 'var(--series-fabulous)' },
            { name: '评论', values: commentValues, color: 'var(--series-comment)' }
          ]"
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
import { FileText, Books, Bookmark, Users, MessageCircle, Stack, Notebook, Clock, ThumbUp, Eye, ArrowRight } from '@vicons/tabler'
import type { Component } from 'vue'
import type { CensusTrendItem, SubmissionCensusType } from '~/types'

definePageMeta({ layout: 'admin', middleware: 'creator' })

const censusApi = useUserCensusApi()

const openEssayDrawer = () => {
  const essayDrawerStore = useEssayDrawerStore()
  essayDrawerStore.open()
}

// ==================== 快捷创作入口 ====================
// theme 对应样式里的 .theme-*（取 --c-icon 作图标色），与上方数据块的文章 / 随笔 / 时光小记同一套
// 说明文字控制在一行内（窄到 1100px 时每栏文本区约 150px，超了会折成两行）
const quickEntries: { title: string; desc: string; icon: Component; theme: 'article' | 'essay' | 'notes'; action: () => void }[] = [
  { title: '写文章', desc: 'Markdown 长文与专栏', icon: FileText, theme: 'article', action: () => navigateTo('/write/article') },
  { title: '记随笔', desc: '随手记一段碎片想法', icon: Notebook, theme: 'essay', action: openEssayDrawer },
  { title: '时光小记', desc: '记录此刻，按时间回看', icon: Clock, theme: 'notes', action: () => navigateTo('/write/note') },
]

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
// theme 对应样式里的 .theme-* 主题色（--c1 / --c2 / --c-icon），值取 censusData 同名字段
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

// 图形与站内语义保持一致：获赞用点赞（心形在站内代表收藏）；专栏、专辑都是合集，分别用一排书、叠层区分
const stats: StatDef[] = [
  { key: 'articleCount', label: '文章', icon: FileText, theme: 'article' },
  { key: 'specialColumnCount', label: '专栏', icon: Books, theme: 'column' },
  { key: 'collectionCount', label: '收藏夹', icon: Bookmark, theme: 'collection' },
  { key: 'followCount', label: '关注', icon: Users, theme: 'follow' },
  { key: 'commentCount', label: '评论', icon: MessageCircle, theme: 'comment' },
  { key: 'albumCount', label: '专辑', icon: Stack, theme: 'album' },
  { key: 'dictumCount', label: '随笔', icon: Notebook, theme: 'essay' },
  { key: 'timeNotesCount', label: '时光小记', icon: Clock, theme: 'notes' },
  { key: 'fansFabulousCount', label: '获赞', icon: ThumbUp, theme: 'fabulous' },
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
  --stat-icon-size: 44px;
  --stat-icon-radius: 14px; /* 纸片圆角 */
  --stat-glyph-size: 22px;
  /* 数值字号介于 --text-2xl(23px) 与 --text-3xl(29px) 之间：五列时数值可用宽约 75px，
     最坏情况「100.5w」在 26px 下占约 70px，再大就放不下 */
  --stat-value-size: 26px;

  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: var(--space-4);
}

/* 圆角数据卡（图标在左、数字与标签在右）：只有灰色底，不出边框也不出投影（投影只给图标块的白纸），hover 墨染。
   彩色只出现在图标（--c-icon）、纸片的同色柔影，以及纸片向卡面晕开的柔光（::before），卡片本身不着色 */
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

/* 晕光：以图标块为圆心晕开一圈同色柔光，让彩纸与灰卡产生关系 */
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
  opacity: 0.14;
  filter: blur(18px);
  pointer-events: none;
}

/* 十套主题色（独立类，数据块与下方快捷入口共用）：--c1 / --c2 沿用改版前的图标渐变色（现用于晕光与纸片柔影）；
   --c-icon 是白纸上图标的颜色，逐个按主色相挑并压深——直接从渐变换算出来的桃色、杏色会发灰 */
.theme-article {
  --c1: #667eea;
  --c2: #764ba2;
  --c-icon: #5b6ce6;
}

.theme-column {
  --c1: #f093fb;
  --c2: #f5576c;
  --c-icon: #ec4f78;
}

.theme-collection {
  --c1: #4facfe;
  --c2: #00f2fe;
  --c-icon: #17acf0;
}

.theme-follow {
  --c1: #43e97b;
  --c2: #38f9d7;
  --c-icon: #1cc388;
}

.theme-comment {
  --c1: #fa709a;
  --c2: #fee140;
  --c-icon: #ea589c;
}

.theme-album {
  --c1: #a18cd1;
  --c2: #fbc2eb;
  --c-icon: #9678de;
}

.theme-essay {
  --c1: #ffecd2;
  --c2: #fcb69f;
  --c-icon: #e2703a;
}

.theme-notes {
  --c1: #89f7fe;
  --c2: #66a6ff;
  --c-icon: #3a8cee;
}

.theme-fabulous {
  --c1: #ff6b6b;
  --c2: #ee5a24;
  --c-icon: #e2473c;
}

.theme-view {
  --c1: #43e97b;
  --c2: #38f9d7;
  --c-icon: #1cc388;
}

/* hover 墨染 */
.stat-cell:hover {
  background: color-mix(in srgb, var(--color-ink) 3%, var(--color-surface));
}

/* 图标块 = 一张白纸片，不叠层：主题色只落在图标（--c-icon）和纸片的同色柔影上（「一张白纸」的纸片语言） */
.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--stat-icon-size);
  height: var(--stat-icon-size);
  flex-shrink: 0;
  color: var(--c-icon);
  background: var(--color-paper);
  border-radius: var(--stat-icon-radius);
  /* 同色柔影托起纸片（中性灰影会显脏），边缘再描一圈极淡的主题色线 */
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--c2) 20%, transparent),
    0 6px 14px -9px color-mix(in srgb, var(--c2) 80%, transparent);
}

/* n-icon 外壳与 svg 同为 1em：图标落在纸片正中 */
.stat-icon :deep(.n-icon) {
  font-size: var(--stat-glyph-size);
}

.stat-icon :deep(svg) {
  width: 1em;
  height: 1em;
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
  /* 行高收紧：数值行 + 标签行合计约 48px，略高于图标块（44px），二者在卡片里垂直居中对齐 */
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
/* 三栏并排、竖细线分栏（一张白纸：不出卡片，靠细线和悬停墨染分区）；
   图标色取各入口 .theme-* 的 --c-icon，与上方数据块同源 */
.quick-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-1);
}

.quick-entry {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: none;
  background: transparent;
  border-radius: var(--radius-md);
  text-align: left;
  font-family: var(--font-body);
  cursor: pointer;
  transition: background-color var(--transition-base);
}

/* 栏与栏之间的竖细线：落在 gap 正中，上下各留白 */
.quick-entry + .quick-entry::before {
  content: '';
  position: absolute;
  left: calc(var(--space-1) / -2);
  top: 22%;
  bottom: 22%;
  width: 1px;
  background: var(--color-border-light);
}

.quick-entry:hover {
  background: color-mix(in srgb, var(--color-ink) 3%, transparent);
}

.quick-entry-icon {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  /* n-icon 默认是 inline-block、行高 1em，图标会贴在方块上沿；改成 flex 才在方块里水平、垂直都居中 */
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  color: var(--c-icon);
  background: color-mix(in srgb, var(--c-icon) 11%, transparent);
  border-radius: 10px;
}

.quick-entry-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.quick-entry-title {
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 1.4;
  color: var(--color-ink);
}

.quick-entry-desc {
  font-size: var(--text-xs);
  line-height: 1.4;
  color: var(--color-ink-muted);
}

.quick-entry-arrow {
  flex-shrink: 0;
  font-size: 16px;
  color: var(--color-ink-faint);
  transition: transform var(--transition-base), color var(--transition-base);
}

.quick-entry:hover .quick-entry-arrow {
  transform: translateX(3px);
  color: var(--c-icon);
}

/* ==================== 分区（透明 + 顶部 hairline） ==================== */
.submission-section,
.quick-actions,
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

/* 数据趋势的折线色（局部造型值，两张图各用各的）：
   线只有 1px，颜色要和页底拉得开对比；「互动」图里获赞、评论两条线同图，必须一眼分得清（红 + 粉太近，评论取蓝）。
   获赞、评论沿用上方数据块的同色图标色；浏览量比「总浏览」数据块的图标色压深一档，否则白底上看不清 */
.trend-grid {
  --series-view: #12a671;
  --series-fabulous: #e2473c;
  --series-comment: #3a8cee;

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
    --stat-icon-size: 34px;
    --stat-glyph-size: 17px;
  }

  .insight-section {
    grid-template-columns: 1fr;
  }

  .trend-grid {
    gap: 20px;
  }

  /* 窄屏：入口改单列，分栏线从竖线改成横线 */
  .quick-grid {
    grid-template-columns: 1fr;
  }

  .quick-entry + .quick-entry::before {
    left: var(--space-3);
    right: var(--space-3);
    top: -2px;
    bottom: auto;
    width: auto;
    height: 1px;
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
