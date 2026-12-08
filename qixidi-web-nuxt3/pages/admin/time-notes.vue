<template>
  <div class="admin-time-notes">
    <!-- 页头：第一行 搜索框 + 搜索 + 筛选 …… 写小记；第二行（点「筛选」展开）是时间范围；第三行左边是小记总数 -->
    <AdminListHeader
      v-model:keyword="searchKeyword"
      v-model:expanded="filtersExpanded"
      placeholder="搜索标题..."
      :active-filters="dateRange ? 1 : 0"
      @search="handleSearch"
    >
      <template #actions>
        <n-button v-if="authStore.isCreator" type="primary" @click="handleCreate">
          <template #icon>
            <n-icon><Plus /></n-icon>
          </template>
          写小记
        </n-button>
      </template>

      <template #filters>
        <!-- 时间范围：按小记的记录日期筛选，选完起止两天即生效 -->
        <AdminDateRangeFilter v-model="dateRange" class="date-filter" />
      </template>

      <!-- 刷新列表时沿用旧的总数，不在加载期间闪成空白；筛不出结果时显示 0 -->
      <template #right>
        <span v-if="!loading || noteList.length" class="total-count">共 {{ total }} 篇</span>
      </template>
    </AdminListHeader>

    <!-- 列表 -->
    <div class="list-section">
      <div v-if="loading && !noteList.length" class="loading-state">
        <n-spin size="large" />
      </div>

      <!-- 空状态（「写小记」常驻页头左端，这里不再重复放一个） -->
      <div v-else-if="!noteList.length" class="empty-state">
        <CommonEmptyState :description="dateRange || searchKeyword ? '没有符合条件的时光小记' : '暂无时光小记'" />
      </div>

      <template v-else>
        <div class="note-list">
          <div
            v-for="note in noteList"
            :key="note.id"
            class="note-item"
          >
            <div class="note-info">
              <span class="note-date" :title="getFullDateTime(note.recordTime)">
                {{ formatNoteDate(note.recordTime) }}
              </span>
              <span class="note-title" @click="handleViewDetail(note)">{{ note.title || '无标题' }}</span>
              <n-icon v-if="note.isContent" size="14" class="content-icon" title="有详情内容"><FileText /></n-icon>
            </div>
            <div class="note-actions">
              <n-button text size="tiny" type="primary" @click="handleEdit(note)">编辑</n-button>
              <n-popconfirm @positive-click="handleDelete(note.id)">
                <template #trigger>
                  <n-button text size="tiny" type="error">删除</n-button>
                </template>
                确定要删除这条小记吗？
              </n-popconfirm>
            </div>
          </div>
        </div>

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
        </div>
      </template>
    </div>

    <!-- 右侧抽屉：详情 -->
    <n-drawer v-model:show="drawerVisible" :width="760" placement="right">
      <n-drawer-content title="小记详情" :closable="true" :native-scrollbar="false">
        <div class="drawer-detail-wrapper">
          <div v-if="detailLoading" class="drawer-loading">
            <n-spin size="medium" />
          </div>
          <TimeNotesDetail v-else-if="currentDetail" :detail="currentDetail" @edit="handleEditById" />
          <div v-else class="drawer-loading">加载失败</div>
        </div>
      </n-drawer-content>
    </n-drawer>
  </div>
</template>

<script setup lang="ts">
import { Plus, FileText } from '@vicons/tabler'
import type { TimeNotesInfo } from '~/types'
import { toQueryDateRange } from '~/utils/url'

definePageMeta({ layout: 'admin', middleware: 'creator' })

const message = useMessage()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const timeNotesApi = useTimeNotesAdminApi()

// 列表 - 从 URL 参数恢复状态
const noteList = ref<any[]>([])
const total = ref(0)
const currentPage = ref(Number(route.query.page) || 1)
const pageSize = ref(Number(route.query.pageSize) || 20)
const searchKeyword = ref(String(route.query.keyword || ''))
// 时间范围（记录日期，yyyy-MM-dd）：同样随 URL 保存；非法值按未筛选处理
const dateRange = ref<[string, string] | null>(toQueryDateRange(route.query))
// 「筛选」行（时间范围）默认收起；带着时间条件从 URL 进来时展开——否则看不到结果为什么被筛过
const filtersExpanded = ref(dateRange.value !== null)
const loading = ref(false)

// 抽屉
const drawerVisible = ref(false)
const currentDetail = ref<TimeNotesInfo | null>(null)
const detailLoading = ref(false)

// 获取列表
const fetchList = async () => {
  loading.value = true
  try {
    const result = await timeNotesApi.getTimeNotesList({
      pageNum: currentPage.value,
      pageSize: pageSize.value,
      title: searchKeyword.value || undefined,
      beginDate: dateRange.value?.[0],
      endDate: dateRange.value?.[1]
    })
    noteList.value = result.rows || []
    total.value = result.total || 0
  } catch {
  } finally {
    loading.value = false
  }
}

// 同步状态到 URL（不产生历史记录）
const syncPageToUrl = () => {
  const query: Record<string, any> = {
    page: currentPage.value,
    pageSize: pageSize.value
  }
  if (searchKeyword.value) {
    query.keyword = searchKeyword.value
  }
  const [begin, end] = dateRange.value || []
  if (begin && end) {
    query.begin = begin
    query.end = end
  }
  router.replace({ query })
}

// 分页切换
const handlePageChange = (page: number) => {
  currentPage.value = page
  syncPageToUrl()
  fetchList()
}

// 每页条数切换
const handlePageSizeChange = (size: number) => {
  pageSize.value = size
  currentPage.value = 1
  syncPageToUrl()
  fetchList()
}

// 搜索
const handleSearch = () => {
  currentPage.value = 1
  syncPageToUrl()
  fetchList()
}

// 时间范围一变就回到第 1 页重新查询
watch(dateRange, handleSearch)

// 格式化日期
const formatNoteDate = (dateStr: string) => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 查看详情
const handleViewDetail = async (note: any) => {
  currentDetail.value = null
  drawerVisible.value = true

  detailLoading.value = true
  try {
    currentDetail.value = await timeNotesApi.getTimeNotesDetail(note.id)
  } catch {
  } finally {
    detailLoading.value = false
  }
}

// 新建
const handleCreate = () => {
  router.push('/write/note')
}

// 编辑（列表按钮）
const handleEdit = (note: any) => {
  router.push(`/write/note/${note.id}`)
}

// 编辑（详情组件内触发）
const handleEditById = (id: number) => {
  drawerVisible.value = false
  router.push(`/write/note/${id}`)
}

// 删除
const handleDelete = async (id: number) => {
  try {
    await timeNotesApi.deleteTimeNotes(id)
    message.success('删除成功')
    if (drawerVisible.value && currentDetail.value?.id === id) {
      drawerVisible.value = false
    }
    fetchList()
  } catch {
  }
}

onMounted(() => fetchList())
</script>

<style scoped>
.admin-time-notes {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  overflow: hidden;
}

/* 页头的通用部分（搜索行、「写小记」+ 总数那一行、底部 hairline）在 AdminListHeader 里 */

/* 时间范围：已选时要完整放下两个 yyyy-MM-dd + 清除图标（极窄屏最宽到整行） */
.date-filter {
  width: 264px;
  max-width: 100%;
}

/* 列表区域：透明（白纸上不出面板底，条目靠 hairline 分行） */
.list-section {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.loading-state,
.empty-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.note-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.note-list::-webkit-scrollbar {
  width: 6px;
}

.note-list::-webkit-scrollbar-thumb {
  background: var(--color-ink-faint);
  border-radius: 3px;
}

.note-list::-webkit-scrollbar-thumb:hover {
  background: var(--color-ink-muted);
}

/* 列表项 */
.note-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-radius: var(--radius-md);
  transition: all var(--transition-fast);
  border-left: 3px solid transparent;
}

.note-item + .note-item {
  border-top: 1px solid var(--color-border-light);
}

.note-info {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  flex: 1;
}

.note-date {
  flex-shrink: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  font-variant-numeric: tabular-nums;
  min-width: 90px;
}

.note-title {
  font-size: var(--text-base);
  color: var(--color-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--transition-fast);
}

.note-title:hover {
  color: var(--color-primary);
}

.content-icon {
  flex-shrink: 0;
  color: var(--color-ink-faint);
}

.note-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  opacity: 0;
  transition: opacity var(--transition-fast);
}

.note-item:hover .note-actions {
  opacity: 1;
}

/* 分页 */
.pagination {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-top: var(--space-4);
  margin-top: var(--space-3);
  border-top: 1px solid var(--color-border-light);
}

/* 抽屉 */
.drawer-detail-wrapper {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.drawer-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}

@media (max-width: 768px) {
  .note-actions {
    opacity: 1;
  }
}
</style>
