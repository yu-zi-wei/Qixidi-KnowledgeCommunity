<template>
  <div class="admin-articles">
    <!-- 页头（公共组件 AdminListHeader）
         第一行：搜索框 + 搜索 + 筛选 …… 写文章
         第二行（点「筛选」展开）：时间 / 分类 / 标签 / 类型，选即生效，与关键字、状态 Tab 叠加；右端是有筛选时的「重置筛选」
         第三行：状态 Tab 在左，「共 N 篇文章」在右 -->
    <AdminListHeader
      v-model:keyword="searchKeyword"
      v-model:expanded="filtersExpanded"
      placeholder="搜索文章标题..."
      :tabs="statusTabs"
      :tab="currentStatus"
      :active-filters="activeFilterCount"
      @search="reload"
      @tab-change="handleTabChange"
    >
      <template #actions>
        <n-button v-if="authStore.isCreator" type="primary" @click="handleCreate">
          <template #icon>
            <n-icon><Plus /></n-icon>
          </template>
          写文章
        </n-button>
      </template>

      <template #filters>
        <!-- 时间范围：公共组件，选完起止两天即生效（v-model 是 yyyy-MM-dd 字符串，直接进请求与 URL） -->
        <AdminDateRangeFilter v-model="filterDateRange" class="filter-date" />
        <div class="filter-selects">
          <n-select
            v-model:value="filterGrouping"
            class="filter-control"
            :class="{ 'is-active': filterGrouping !== null }"
            :options="groupingOptions"
            placeholder="分类"
            size="medium"
            clearable
            filterable
          />
          <n-select
            v-model:value="filterLabel"
            class="filter-control"
            :class="{ 'is-active': filterLabel !== null }"
            :options="labelOptions"
            placeholder="标签"
            size="medium"
            clearable
            filterable
          />
          <n-select
            v-model:value="filterType"
            class="filter-control filter-type"
            :class="{ 'is-active': filterType !== null }"
            :options="typeOptions"
            placeholder="类型"
            size="medium"
            clearable
          />
        </div>
        <n-button v-if="hasFilter" class="filter-reset" text size="small" @click="resetFilters">
          <template #icon>
            <n-icon><Refresh /></n-icon>
          </template>
          重置筛选
        </n-button>
      </template>

      <template #right>
        <span v-if="!pending" class="total-count">共 {{ total }} 篇文章</span>
      </template>
    </AdminListHeader>
    <!-- 文章列表区域 -->
    <div class="list-section">
      <!-- 加载状态 -->
      <div v-if="pending" class="loading-state">
        <n-spin size="large" />
      </div>

      <!-- 空状态：带筛选条件时提示调整条件，并提供一键重置 -->
      <div v-else-if="!articleList.length" class="empty-state">
        <CommonEmptyState :description="hasFilter || searchKeyword ? '没有符合条件的文章' : '暂无文章'">
          <n-button v-if="hasFilter" text type="primary" size="small" @click="resetFilters">重置筛选</n-button>
        </CommonEmptyState>
      </div>

      <!-- 文章列表 -->
      <template v-else>
        <div class="article-list">
          <div
            v-for="article in articleList"
            :key="article.id"
            class="article-item"
          >
            <!-- 封面图 -->
            <div class="article-cover" v-if="article.articleCover">
              <img :src="article.articleCover" :alt="article.articleTitle" />
            </div>
            <div class="article-cover cover-placeholder" v-else>
              <n-icon size="28"><FileText /></n-icon>
            </div>

            <!-- 文章信息 -->
            <div class="article-content">
              <h3 class="article-title">
                <NuxtLink :to="`/articles/${article.id}`" target="_blank" class="article-title-link">
                  {{ article.articleTitle }}
                </NuxtLink>
                <ArticleTypeBadge :type="article.type" />
              </h3>
              <p v-if="article.articleAbstract" class="article-abstract">{{ article.articleAbstract }}</p>

              <!-- 统计数据 -->
              <div class="article-stats">
                <span class="admin-stat">
                  <n-icon><Eye /></n-icon>
                  {{ article.numberTimes || 0 }}
                </span>
                <span class="admin-stat">
                  <n-icon><ThumbUp /></n-icon>
                  {{ article.likeTimes || 0 }}
                </span>
                <span class="admin-stat">
                  <n-icon><MessageCircle /></n-icon>
                  {{ article.commentTimes || 0 }}
                </span>
              </div>

              <!-- 底部：时间和状态 + 操作按钮 -->
              <div class="article-footer">
                <span class="meta-time" :title="getFullDateTime(article.createTime)">
                  <n-icon><Clock /></n-icon>
                  {{ formatTime(article.createTime) }}
                </span>
                <span class="status-badge" :class="getStatusClass(article.auditState)">
                  {{ getStatusText(article.auditState) }}
                </span>
                <span class="footer-spacer"></span>
                <n-button text size="tiny" type="primary" @click="handleEdit(article.id)">
                  编辑
                </n-button>
                <n-popconfirm @positive-click="handleDelete(article.id)">
                  <template #trigger>
                    <n-button text size="tiny" type="error">删除</n-button>
                  </template>
                  确定要删除这篇文章吗？
                </n-popconfirm>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- 分页 -->
      <div v-if="total > pageSize" class="pagination">
        <n-pagination
          v-model:page="currentPage"
          v-model:page-size="pageSize"
          :item-count="total"
          show-size-picker
          :page-sizes="[20, 50]"
          :page-slot="5"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
        <span class="pagination-total">共 {{ total }} 条</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { FileText, Eye, ThumbUp, MessageCircle, Clock, Plus, Refresh } from '@vicons/tabler'
import type { SelectOption } from 'naive-ui'
import type { AdminArticleItem, GroupingInfo, LabelInfo } from '~/types'
import { ArticleAuditState, ArticleType } from '~/types'
import { formatTime, getFullDateTime } from '~/utils/formatTime'
import { toQueryDateRange } from '~/utils/url'

definePageMeta({ layout: 'admin', middleware: 'creator' })

const route = useRoute()
const router = useRouter()
const message = useMessage()
const authStore = useAuthStore()
const articleApi = useAdminArticleApi()
const groupingApi = useGroupingApi()
const labelApi = useLabelApi()

// 状态 Tab 配置
const statusTabs = [
  { label: '全部', value: undefined },
  { label: '已发布', value: ArticleAuditState.PUBLISHED },
  { label: '审核中', value: ArticleAuditState.REVIEWING },
  { label: '草稿', value: ArticleAuditState.DRAFT }
]

// 从 URL 恢复状态
const searchKeyword = ref(String(route.query.keyword || ''))
const currentStatus = ref(route.query.status ? Number(route.query.status) : undefined)
const currentPage = ref(Number(route.query.page) || 1)
const pageSize = ref(Number(route.query.pageSize) || 20)

// 筛选条件（时间 / 分类 / 标签 / 类型）：同样随 URL 保存，刷新与前进后退可恢复；非法值一律按未筛选处理
const toQueryId = (key: string): number | null => {
  const raw = route.query[key]
  return typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : null
}
const filterDateRange = ref<[string, string] | null>(toQueryDateRange(route.query))
const filterGrouping = ref<number | null>(toQueryId('grouping'))
const filterLabel = ref<number | null>(toQueryId('label'))
const filterType = ref<number | null>(toQueryId('type'))

const hasFilter = computed(() =>
  filterDateRange.value !== null
  || filterGrouping.value !== null
  || filterLabel.value !== null
  || filterType.value !== null
)
const activeFilterCount = computed(() =>
  [filterDateRange.value, filterGrouping.value, filterLabel.value, filterType.value].filter(v => v !== null).length
)

// 「筛选」行默认收起；带着筛选条件进来（如从 URL 恢复）时自动展开——否则看不到结果为什么被筛过
const filtersExpanded = ref(hasFilter.value)

// 分类 / 标签选项与写文章页同源（全站分类、全站标签）
const groupings = ref<GroupingInfo[]>([])
const labels = ref<LabelInfo[]>([])
const groupingOptions = computed<SelectOption[]>(() =>
  groupings.value.map(item => ({ label: item.groupingName, value: item.id }))
)
const labelOptions = computed<SelectOption[]>(() =>
  labels.value.map(item => ({ label: item.labelName, value: item.id }))
)
const typeOptions: SelectOption[] = [
  { label: '原创', value: ArticleType.ORIGINAL },
  { label: '转载', value: ArticleType.REPRINT },
  { label: '翻译', value: ArticleType.TRANSLATION }
]

// 文章列表数据
const articleList = ref<AdminArticleItem[]>([])
const total = ref(0)
const pending = ref(false)

// 同步状态到 URL
const syncToUrl = () => {
  const query: Record<string, any> = {
    page: currentPage.value,
    pageSize: pageSize.value
  }
  if (searchKeyword.value) query.keyword = searchKeyword.value
  if (currentStatus.value !== undefined) query.status = currentStatus.value
  const [begin, end] = filterDateRange.value || []
  if (begin && end) {
    query.begin = begin
    query.end = end
  }
  if (filterGrouping.value !== null) query.grouping = filterGrouping.value
  if (filterLabel.value !== null) query.label = filterLabel.value
  if (filterType.value !== null) query.type = filterType.value
  router.replace({ query })
}

// 获取文章列表
let fetchSeq = 0
const fetchArticles = async () => {
  const seq = ++fetchSeq
  pending.value = true
  try {
    const [beginCreateTime, endCreateTime] = filterDateRange.value || []
    const result = await articleApi.getArticleList({
      pageNum: currentPage.value,
      pageSize: pageSize.value,
      articleTitle: searchKeyword.value || undefined,
      auditState: currentStatus.value,
      groupingId: filterGrouping.value ?? undefined,
      labelId: filterLabel.value?.toString(),
      type: filterType.value ?? undefined,
      params: beginCreateTime ? { beginCreateTime, endCreateTime } : undefined
    })
    // 等待期间条件又变过：这是过期响应，丢弃，避免慢回来的旧结果盖掉新结果
    if (seq !== fetchSeq) return
    articleList.value = result.rows || []
    total.value = result.total || 0
  } catch {
  } finally {
    if (seq === fetchSeq) pending.value = false
  }
}

// 加载筛选选项
const loadFilterOptions = async () => {
  try {
    const [groupingList, labelList] = await Promise.all([groupingApi.getList(), labelApi.getList()])
    groupings.value = groupingList
    labels.value = labelList
  } catch {}
}

// 条件变化（搜索 / 筛选 / Tab / 每页条数）：回到第 1 页重新查询
const reload = () => {
  currentPage.value = 1
  syncToUrl()
  fetchArticles()
}

// 筛选条件一变就回到第 1 页重新查询（同一 tick 内多个条件一起变只触发一次）
watch([filterDateRange, filterGrouping, filterLabel, filterType], reload)

// 重置筛选：只负责清空条件，查询由上面的 watch 触发
const resetFilters = () => {
  filterDateRange.value = null
  filterGrouping.value = null
  filterLabel.value = null
  filterType.value = null
}

// Tab 切换
const handleTabChange = (status: number | undefined) => {
  currentStatus.value = status
  reload()
}

// 分页切换
const handlePageChange = (page: number) => {
  currentPage.value = page
  syncToUrl()
  fetchArticles()
}

// 每页条数切换
const handlePageSizeChange = (size: number) => {
  pageSize.value = size
  reload()
}

// 新建文章
const handleCreate = () => {
  router.push('/write/article')
}

// 编辑文章
const handleEdit = (id: number) => {
  router.push(`/write/article/${id}`)
}

// 删除文章
const handleDelete = async (id: number) => {
  try {
    await articleApi.deleteArticle(id)
    message.success('删除成功')
    fetchArticles()
  } catch {
  }
}

// 获取状态文本
const getStatusText = (state: number): string => {
  switch (state) {
    case ArticleAuditState.REVIEWING: return '审核中'
    case ArticleAuditState.PUBLISHED: return '已发布'
    case ArticleAuditState.REJECTED: return '审核不通过'
    case ArticleAuditState.DRAFT: return '草稿'
    default: return '未知'
  }
}

// 获取状态样式类
const getStatusClass = (state: number): string => {
  switch (state) {
    case ArticleAuditState.REVIEWING: return 'status-reviewing'
    case ArticleAuditState.PUBLISHED: return 'status-published'
    case ArticleAuditState.REJECTED: return 'status-rejected'
    case ArticleAuditState.DRAFT: return 'status-draft'
    default: return ''
  }
}

// 初始化：列表与筛选选项并行加载，列表不必等选项
onMounted(() => {
  fetchArticles()
  loadFilterOptions()
})
</script>

<style scoped>
.admin-articles {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow: hidden;
}

/* 页头的通用部分（搜索行、筛选行、页签行的底线）在 AdminListHeader 里；这里只有本页的筛选控件 */

/* 时间范围是成对输入框：已选时要完整放下两个 yyyy-MM-dd + 清除图标，比单值下拉宽 */
.filter-date {
  width: 264px;
}

/* 分类 / 标签 / 类型三个下拉：宽屏与时间范围同排，窄屏整组换到下一行 */
.filter-selects {
  display: flex;
  gap: var(--space-2);
  min-width: 0;
}

.filter-control {
  width: 132px;
}

.filter-type {
  width: 104px;
}

/* 筛选下拉：与搜索框同样带边框的选择框——未选是灰字，已选是浅蓝纸底 + 墨蓝字 + 同色细边框（与侧栏菜单选中同一语言）；
   时间范围的样式内聚在公共组件 AdminDateRangeFilter 里。
   Naive 的主题变量挂在内层节点 .n-base-selection 的 inline style 上，类选择器压不过，覆盖必须 !important */
.filter-control :deep(.n-base-selection) {
  --n-text-color: var(--color-ink) !important;
  --n-placeholder-color: var(--color-ink-muted) !important;
  --n-arrow-color: var(--color-ink-muted) !important;
  --n-icon-color: var(--color-ink-muted) !important;
}

.filter-control.is-active :deep(.n-base-selection) {
  --n-color: var(--color-primary-light) !important;
  --n-color-active: var(--color-primary-light) !important;
  --n-color-focus: var(--color-primary-light) !important;
  --n-text-color: var(--color-primary) !important;
  --n-placeholder-color: var(--color-primary) !important;
  --n-arrow-color: var(--color-primary) !important;
  --n-icon-color: var(--color-primary) !important;
  --n-clear-color: var(--color-primary) !important;
  --n-border: 1px solid color-mix(in srgb, var(--color-primary) 40%, transparent) !important;
}

/* 已选文案画在 input 上：input 不继承字重，Naive 的 --n-font-weight 对它不生效，字重直接给 */
.filter-control.is-active :deep(.n-base-selection-input) {
  font-weight: 500;
}

/* 「重置筛选」靠筛选行的最右端；筛选换行后它自己占一行，同样靠右 */
.filter-reset {
  flex-shrink: 0;
  margin-left: auto;
}

/* 列表区域：透明（白纸上不出面板底，卡片各自成块）；与页头的间距由容器 gap 提供 */
.list-section {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.loading-state,
.empty-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.article-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  /* 不出卡片：行间靠 hairline 分隔，不用间距 */
  gap: 0;
  padding-right: 8px;
  margin-right: -8px;
}

.article-list::-webkit-scrollbar {
  width: 6px;
}

.article-list::-webkit-scrollbar-thumb {
  background: var(--color-ink-faint);
  border-radius: 3px;
}

.article-list::-webkit-scrollbar-thumb:hover {
  background: var(--color-ink-muted);
}

/* 文章行：不出卡片——透明行 + hairline 分行（与门户文章列表同语言），hover 墨染 */
.article-item {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 16px;
  transition: background-color var(--transition-base);
}

.article-item + .article-item {
  border-top: 1px solid var(--color-border-light);
}

.article-item:hover {
  background: color-mix(in srgb, var(--color-ink) 3%, transparent);
}

/* 封面图 */
.article-cover {
  width: 120px;
  height: 80px;
  border-radius: var(--radius-md);
  overflow: hidden;
  flex-shrink: 0;
  background: var(--color-surface-dim);
}

.article-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform var(--transition-slow);
}

.article-item:hover .article-cover img {
  transform: scale(1.05);
}

.cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-surface-dim);
  color: var(--color-ink-muted);
}

/* 文章内容 */
.article-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 标题行：标题 + 类型标记（转载/翻译）。标题单行省略，标记不参与收缩 */
.article-title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-base);
  font-weight: 600;
  margin: 0;
}

.article-title-link {
  min-width: 0; /* flex 子项默认 min-width:auto，不断链标题省略号不生效 */
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-ink);
  text-decoration: none;
  transition: color var(--transition-base);
}

.article-title-link:hover {
  color: var(--color-primary);
}

.article-abstract {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  margin: 4px 0 0;
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 统计数据 */
.article-stats {
  display: flex;
  align-items: center;
  gap: 16px;
}

.admin-stat {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
}

.admin-stat .n-icon {
  font-size: 15px;
}

/* 底部行：元信息 + 操作按钮 */
.article-footer {
  display: flex;
  align-items: center;
  gap: 10px;
}

.footer-spacer {
  flex: 1;
}

.meta-time {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--text-xs);
  color: var(--color-ink-faint);
}

.meta-time .n-icon {
  font-size: 14px;
}

/* 状态徽章 */
.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  font-size: 12px;
  font-weight: 500;
  border-radius: var(--radius-full);
  white-space: nowrap;
}

.status-published {
  background: rgba(34, 197, 94, 0.1);
  color: #22c55e;
}

.status-reviewing {
  background: rgba(234, 179, 8, 0.1);
  color: #eab308;
}

.status-rejected {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
}

.status-draft {
  background: rgba(107, 114, 128, 0.1);
  color: #6b7280;
}

/* 操作按钮 */
.article-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.article-actions .n-button {
  font-size: 13px;
}

/* 分页 */
.pagination {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding-top: 16px;
  margin-top: 12px;
  border-top: 1px solid var(--color-border-light);
}

.pagination-total {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
}

/* 窄屏：筛选一整行（含「重置筛选」）约 740px；内容区宽 = 视口 − 侧栏 220 − 间距 24 −（内边距 24 + 右侧留白 16），
   视口 1050 以下放不下——时间范围独占一行（不拉满整行，两个日期撑开太远），三个下拉平分下一行，「重置筛选」靠右另起一行 */
@media (max-width: 1050px) {
  .filter-date {
    width: min(100%, 300px);
  }

  .filter-selects {
    flex: 1 1 100%;
  }

  .filter-control {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
  }
}

/* 响应式 */
@media (max-width: 768px) {
  .article-item {
    flex-wrap: wrap;
    padding: 12px;
  }

  .article-cover {
    width: 48px;
    height: 36px;
  }

  .article-info {
    width: calc(100% - 62px);
  }

  .article-actions {
    width: 100%;
    justify-content: flex-end;
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--color-border-light);
  }
}
</style>
