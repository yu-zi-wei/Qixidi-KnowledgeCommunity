<template>
  <div class="write-page">
    <!-- 主内容区：分栏布局 -->
    <div class="main-content">
      <!-- 左侧：编辑器 -->
      <div class="editor-area">
        <ArticleEditor
          ref="editorRef"
          :initial-data="initialArticle"
          :groupings="groupings"
          :labels="labels"
          :specials="specials"
        />
      </div>

      <!-- 右侧：配置面板 -->
      <div class="config-panel">
        <!-- 配置内容（可滚动） -->
        <div class="config-content">
          <div class="config-header">
            <h3 class="config-title">发布设置</h3>
            <n-button text @click="handleBack" class="back-link">
              <template #icon>
                <ArrowLeft class="icon-small" />
              </template>
              返回
            </n-button>
          </div>

          <!-- 最近文章（可折叠）：按状态看最近 5 篇，行式列表，点一行去编辑 -->
          <div class="config-section">
            <div class="section-header-clickable" @click="showRecentArticles = !showRecentArticles">
              <div class="section-header-left">
                <label class="section-label">最近文章</label>
                <!-- 状态筛选：文字胶囊，选中 = 浅蓝纸底 + 墨蓝字 -->
                <div class="status-filters">
                  <span
                    v-for="item in statusFilterOptions"
                    :key="item.value"
                    class="status-filter-item"
                    :class="{ active: articleStatusFilter === item.value }"
                    @click.stop="handleStatusFilter(item.value)"
                  >
                    {{ item.label }}
                  </span>
                </div>
              </div>
              <n-icon size="16" class="section-toggle" :class="{ 'is-open': showRecentArticles }">
                <ChevronDown />
              </n-icon>
            </div>
            <n-collapse-transition>
              <div v-show="showRecentArticles" class="recent-articles">
                <div
                  v-for="article in recentArticles"
                  :key="article.id"
                  class="recent-article-item"
                  @click="handleEditArticle(article.id)"
                >
                  <span class="article-title-text">{{ article.articleTitle }}</span>
                  <span class="article-time" :title="getFullDateTime(String(article.createTime))">
                    {{ formatTime(String(article.createTime)) }}
                  </span>
                </div>
                <p v-if="recentArticles.length === 0" class="recent-empty">暂无文章</p>
                <NuxtLink
                  v-else
                  :to="{ path: '/admin/articles', query: { status: articleStatusFilter } }"
                  class="recent-more"
                >
                  全部文章
                  <n-icon :size="14"><ArrowRight /></n-icon>
                </NuxtLink>
              </div>
            </n-collapse-transition>
          </div>

          <!-- 封面上传 -->
          <div class="config-section">
            <label class="section-label">封面图</label>
            <ImageUpload
              v-model="formData.articleCover"
              :max-size="5 * 1024 * 1024"
            />
            <p class="section-hint">推荐尺寸 16:9，最大 5MB</p>
          </div>

          <!-- 分类选择（卡片式） -->
          <div class="config-section">
            <label class="section-label">分类 <span class="required">*</span></label>
            <div class="category-grid">
              <div
                v-for="category in groupings"
                :key="category.id"
                :class="['category-card', { active: formData.groupingId === category.id }]"
                @click="handleSelectCategory(category.id)"
              >
                {{ category.groupingName }}
              </div>
            </div>
          </div>

          <!-- 摘要 + AI生成 -->
          <div class="config-section">
            <div class="section-label-row">
              <label class="section-label">摘要</label>
              <n-switch
                v-model:value="formData.abstractSelect"
                size="small"
              >
                <template #checked>AI</template>
                <template #unchecked>手动</template>
              </n-switch>
            </div>
            <n-input
              v-if="!formData.abstractSelect"
              v-model:value="formData.articleAbstract"
              type="textarea"
              placeholder="简要描述文章内容..."
              :rows="5"
              :maxlength="200"
              show-count
            />
            <div v-else class="ai-hint-text">
              AI 将根据文章内容自动生成摘要
            </div>
          </div>

          <!-- 标签选择 -->
          <div class="config-section">
            <label class="section-label">标签 <span class="required">*</span></label>
            <n-select
              v-model:value="selectedLabelIds"
              :options="labelOptions"
              placeholder="选择标签（最多3个）"
              multiple
              :max-tag-count="3"
              filterable
              @update:value="handleLabelChange"
            />
          </div>

          <!-- 专栏选择 -->
          <div class="config-section">
            <label class="section-label">专栏</label>
            <div class="special-select-row">
              <n-select
                v-model:value="formData.specialId"
                :options="specialOptions"
                placeholder="选择专栏（可选）"
                clearable
                filterable
              />
              <n-button class="special-create-btn" @click="showSpecialDialog = true">
                + 新建
              </n-button>
            </div>
          </div>

          <!-- 文章类型 -->
          <div class="config-section">
            <label class="section-label">类型</label>
            <n-button-group>
              <n-button
                :type="localArticleType === 1 ? 'primary' : 'default'"
                @click="localArticleType = 1"
              >
                原创
              </n-button>
              <n-button
                :type="localArticleType === 2 ? 'primary' : 'default'"
                @click="localArticleType = 2"
              >
                转载
              </n-button>
              <n-button
                :type="localArticleType === 3 ? 'primary' : 'default'"
                @click="localArticleType = 3"
              >
                翻译
              </n-button>
            </n-button-group>

            <!-- 转载/翻译地址 -->
            <n-input
              v-if="localArticleType === 2 || localArticleType === 3"
              v-model:value="formData.reprintUrl"
              type="text"
              placeholder="请输入原文链接"
              style="margin-top: 8px"
            />
          </div>
        </div>

        <!-- 底部操作按钮（固定） -->
        <div class="config-footer">
          <n-button @click="handleQuickSaveDraft" :disabled="isSubmitting" size="medium">
            保存草稿
          </n-button>
          <n-button
            type="primary"
            @click="handlePublish"
            :disabled="isSubmitting"
            :loading="isSubmitting"
            size="medium"
          >
            {{ buttonText }}
          </n-button>
        </div>
      </div>
    </div>
  </div>

  <!-- 新建专栏弹窗 -->
  <ArticleSpecialCreateDialog
    v-model:show="showSpecialDialog"
    @success="handleSpecialCreated"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { ArrowLeft, ChevronDown, ArrowRight } from '@vicons/tabler'
import type { ArticleForm, GroupingInfo, LabelInfo, SpecialInfo } from '~/types'
import { ArticleAuditState } from '~/types'
import { formatTime, getFullDateTime } from '~/utils/formatTime'

interface Props {
  articleId?: string  // 新增：文章 ID（用于编辑模式）
  groupings: GroupingInfo[]
  labels: LabelInfo[]
  specials: SpecialInfo[]
}

const props = withDefaults(defineProps<Props>(), {
  articleId: undefined,
  groupings: () => [],
  labels: () => [],
  specials: () => []
})

const emit = defineEmits<{
  /** 专栏创建成功（页面据此刷新专栏列表） */
  specialCreated: [id: number]
}>()

const route = useRoute()
const router = useRouter()
const message = useMessage()
const dialog = useDialog()
const articleApi = useArticleApi()

const editorRef = ref<InstanceType<typeof ArticleEditor>>()
const isSubmitting = ref(false)

// 表单数据（引用编辑器的 form）
const formData = computed(() => editorRef.value?.form || ({} as ArticleForm))

// 最近文章
const showRecentArticles = ref(false)
const recentArticles = ref<any[]>([])

// 最近文章状态筛选（默认草稿）
const articleStatusFilter = ref<number>(ArticleAuditState.DRAFT)
const statusFilterOptions = [
  { label: '草稿', value: ArticleAuditState.DRAFT },
  { label: '已发布', value: ArticleAuditState.PUBLISHED },
  { label: '审核中', value: ArticleAuditState.REVIEWING },
  { label: '未通过', value: ArticleAuditState.REJECTED }
]

// 文章类型本地状态（用于类型切换）
const localArticleType = ref<1 | 2 | 3>(1)

// 同步 type 到 form
watch(() => formData.value.type, (newVal) => {
  if (newVal) {
    localArticleType.value = newVal
  }
}, { immediate: true })

// 同步 localArticleType 到 form（确保 form 存在）
watch(localArticleType, (newVal) => {
  const form = formData.value
  if (form && Object.keys(form).length > 0) {
    form.type = newVal
  }
}, { immediate: true })

// 确保编辑器加载后 type 被正确设置
onMounted(() => {
  nextTick(() => {
    const form = formData.value
    if (form && !form.type) {
      form.type = localArticleType.value
    }
  })
})

// 从路由获取文章 ID（优先使用 prop，其次从 route 获取）
const currentArticleId = computed(() => props.articleId || route.params.id as string | undefined)

// 加载文章数据（如果提供了 ID）
const { data: articleDetail } = await useAsyncData(
  computed(() => currentArticleId.value ? `article-edit-${currentArticleId.value}` : 'article-edit-new'),
  () => currentArticleId.value ? articleApi.getDetail(currentArticleId.value) : Promise.resolve(null)
)

// 准备初始文章数据
const initialArticle = computed(() => {
  if (!articleDetail.value) return {}
  const data = articleDetail.value
  return {
    id: data.id,
    articleTitle: data.articleTitle || '',
    articleContent: data.articleContent || '',
    articleCover: data.articleCover || '',
    articleAbstract: data.articleAbstract || '',
    type: data.type || 1,
    reprintUrl: data.reprintUrl || '',
    groupingId: data.groupingId,
    labelIds: data.labelIds || [],
    specialId: data.specialId,
    abstractSelect: data.abstractSelect !== undefined
      ? data.abstractSelect
      : !(data.articleAbstract && data.articleAbstract.trim()) // 摘要有内容则不打开 AI，为空才默认打开
  }
})

// 标签选择（直接从已加载的 initialArticle 初始化，不依赖 watch）
const selectedLabelIds = ref<number[]>(initialArticle.value?.labelIds || [])

// 分类选项
const groupingOptions = computed(() =>
  props.groupings.map(item => ({
    label: item.groupingName,
    value: item.id
  }))
)

// 标签选项
const labelOptions = computed(() =>
  props.labels.map(item => ({
    label: item.labelName,
    value: item.id
  }))
)

// 专栏选项
const specialOptions = computed(() =>
  props.specials.map(item => ({
    label: item.specialName,
    value: item.id
  }))
)

// 新建专栏弹窗
const showSpecialDialog = ref(false)

// 专栏创建成功：自动选中新专栏，并通知页面刷新专栏列表
const handleSpecialCreated = (id: number) => {
  formData.value.specialId = id
  emit('specialCreated', id)
}

// 是否为编辑模式
const isEdit = computed(() => !!currentArticleId.value)

// 按钮文本
const buttonText = computed(() => isEdit.value ? '更新文章' : '发布文章')

// 获取最近文章
const fetchRecentArticles = async () => {
  try {
    const params: any = {
      pageNum: 1,
      pageSize: 5
    }
    // 只有选择了特定状态时才传 auditState
    if (articleStatusFilter.value !== undefined) {
      params.auditState = articleStatusFilter.value
    }
    const result = await articleApi.getLatelyArticleList(params)
    recentArticles.value = result.rows || []
  } catch (error) {
    console.error('获取最近文章失败:', error)
  }
}

// 编辑文章（导航到编辑路由）
const handleEditArticle = (id: number) => {
  navigateTo(`/write/article/${id}`)
}

// 处理状态筛选
const handleStatusFilter = (status: number) => {
  articleStatusFilter.value = status
  fetchRecentArticles()
}

// 组件挂载时获取最近文章
onMounted(() => {
  fetchRecentArticles()
})

// 选择分类
const handleSelectCategory = (categoryId: number) => {
  const form = formData.value
  if (form?.groupingId === categoryId) {
    form.groupingId = undefined
  } else {
    form.groupingId = categoryId
  }
}

// 标签选择限制（最多3个）
const handleLabelChange = (value: number[]) => {
  if (value.length > 3) {
    selectedLabelIds.value = value.slice(0, 3)
    message.warning('最多只能选择3个标签')
  } else {
    selectedLabelIds.value = value
  }
}

// 快速保存草稿（不打开抽屉）
const handleQuickSaveDraft = async () => {
  const form = formData.value
  if (!form?.articleTitle?.trim()) {
    message.warning('请先输入文章标题')
    return
  }

  try {
    form.status = 0
    form.labelIds = selectedLabelIds.value
    const result = await articleApi.saveDraft(form)

    // 保存返回的 ID 到表单，后续操作都是更新而非新增
    if (result?.id) {
      form.id = result.id
    }

    message.success('草稿保存成功')
  } catch {
  }
}

// 表单验证
const validateForm = (): boolean => {
  const form = formData.value
  if (!form?.articleTitle?.trim()) {
    message.error('请输入文章标题')
    return false
  }
  if (!form?.articleContent?.trim()) {
    message.error('请输入文章内容')
    return false
  }
  if (!form?.groupingId) {
    message.error('请选择分类')
    return false
  }
  if (!selectedLabelIds.value || selectedLabelIds.value.length === 0) {
    message.error('请选择至少一个标签')
    return false
  }
  return true
}

// 发布文章
const handlePublish = async () => {
  // 发布前强制同步 type（确保在验证前同步）
  const form = formData.value
  if (form && localArticleType.value) {
    form.type = localArticleType.value
  }

  if (!validateForm()) return

  dialog.success({
    title: '确认发布',
    content: isEdit.value ? '确定要更新这篇文章吗？' : '确定要发布这篇文章吗？发布后将对所有用户可见。',
    positiveText: isEdit.value ? '更新' : '发布',
    negativeText: '继续编辑',
    onPositiveClick: async () => {
      isSubmitting.value = true
      try {
        const form = formData.value
        form.status = 1
        form.labelIds = selectedLabelIds.value

        await articleApi.insertArticle(form)
        message.success(isEdit.value ? '文章更新成功！' : '文章发布成功！')
        setTimeout(() => {
          if (isEdit.value && form.id) {
            navigateTo(`/articles/${form.id}`)
          } else {
            navigateTo('/')
          }
        }, 500)
      } catch {
      } finally {
        isSubmitting.value = false
      }
    }
  })
}

// 返回
const handleBack = () => {
  router.back()
}
</script>

<style scoped>
.write-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--color-page-bg);
  overflow: hidden;
}

/* 主内容区：分栏布局 */
.main-content {
  flex: 1;
  display: flex;
  overflow: hidden;
  min-height: 0;
}

/* 左侧编辑器 */
.editor-area {
  flex: 7;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* 右侧配置面板（与编辑区同处一张白纸，靠 hairline 竖线分隔） */
.config-panel {
  flex: 3;
  min-width: 320px;
  max-width: 420px;
  display: flex;
  flex-direction: column;
  background: var(--color-surface-warm);
  border-left: 1px solid var(--color-border-light);
  overflow: hidden;
}

.config-content {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* 配置面板头部 */
.config-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--color-border-light);
}

.config-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-ink);
  margin: 0;
}

.back-link {
  font-size: 14px;
  color: var(--color-ink-light);
}

.back-link:hover {
  color: var(--color-primary);
}

.icon-small {
  width: 16px;
  height: 16px;
  stroke-width: 1.5;
}

/* 配置区块 */
.config-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--color-ink);
  margin-bottom: 0;
}

/* 专栏下拉与新建按钮同行 */
.special-select-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.special-select-row .n-select {
  flex: 1;
}

.special-create-btn {
  flex-shrink: 0;
}

.section-hint {
  font-size: 13px;
  color: var(--color-ink-muted);
  margin: 0;
  line-height: 1.4;
}

.required {
  color: var(--color-danger);
  margin-left: 2px;
}

/* 可点击的区块头部 */
.section-header-clickable {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  user-select: none;
}

.section-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  flex-wrap: wrap;
}

.section-header-clickable .section-label {
  cursor: pointer;
  margin-bottom: 0;
}

/* 折叠箭头 */
.section-toggle {
  color: var(--color-ink-muted);
  transition: transform var(--transition-base);
}

.section-toggle.is-open {
  transform: rotate(180deg);
}

/* 状态筛选：文字胶囊，选中 = 浅蓝纸底 + 墨蓝字 */
.status-filters {
  display: flex;
  gap: 2px;
}

.status-filter-item {
  padding: 2px 9px;
  font-size: var(--text-xs);
  line-height: 20px;
  color: var(--color-ink-muted);
  white-space: nowrap;
  border-radius: var(--radius-full);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.status-filter-item:hover {
  color: var(--color-ink);
  background: color-mix(in srgb, var(--color-ink) 4%, transparent);
}

.status-filter-item.active {
  color: var(--color-primary);
  background: var(--color-primary-light);
  font-weight: 500;
}

/* 最近文章：透明行 + hairline 分行（不出卡片），一行一篇——标题在左、时间在右 */
.recent-articles {
  display: flex;
  flex-direction: column;
  margin-top: 4px;
}

.recent-article-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 7px 6px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.recent-article-item + .recent-article-item {
  border-top: 1px solid var(--color-border-light);
}

.recent-article-item:hover {
  background: color-mix(in srgb, var(--color-ink) 3%, transparent);
}

.article-title-text {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  color: var(--color-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color var(--transition-fast);
}

.recent-article-item:hover .article-title-text {
  color: var(--color-primary);
}

.article-time {
  flex-shrink: 0;
  font-size: var(--text-xs);
  color: var(--color-ink-faint);
  white-space: nowrap;
}

.recent-empty {
  margin: 0;
  padding: 12px 6px;
  font-size: var(--text-xs);
  color: var(--color-ink-faint);
  text-align: center;
}

/* 「全部文章」：去文章管理页看同一状态下的全部文章 */
.recent-more {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  align-self: flex-end;
  margin-top: 4px;
  padding: 2px 6px;
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  text-decoration: none;
  transition: color var(--transition-fast);
}

.recent-more:hover {
  color: var(--color-primary);
}

/* AI 提示文字 */
.ai-hint-text {
  font-size: 14px;
  color: var(--color-primary);
  padding: 12px;
  background: var(--color-primary-light);
  border-radius: var(--radius-sm);
  line-height: 1.5;
}

/* 摘要区域头部 */
.section-label-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.section-label-row .section-label {
  margin-bottom: 0;
}

/* 文章类型按钮组 */
:deep(.n-button-group .n-button) {
  flex: 1;
  border-radius: 0 !important;
}

:deep(.n-button-group .n-button:first-child) {
  border-top-left-radius: var(--radius-sm) !important;
  border-bottom-left-radius: var(--radius-sm) !important;
}

:deep(.n-button-group .n-button:last-child) {
  border-top-right-radius: var(--radius-sm) !important;
  border-bottom-right-radius: var(--radius-sm) !important;
}

:deep(.n-button-group .n-button:not(:last-child)) {
  border-right: none;
}

/* 分类卡片网格 - 3列 */
.category-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.category-card {
  padding: 12px 8px;
  text-align: center;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--transition-base);
  font-size: 14px;
  color: var(--color-ink);
  user-select: none;
}

.category-card:hover {
  border-color: var(--color-primary);
  background: var(--color-primary-light);
}

.category-card.active {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: var(--color-paper);
  font-weight: 500;
}

/* 底部操作按钮（固定） */
.config-footer {
  display: flex;
  gap: 12px;
  padding: 16px 24px;
  border-top: 1px solid var(--color-border-light);
  background: var(--color-surface);
  flex-shrink: 0;
}

.config-footer .n-button {
  flex: 1;
}

/* 响应式 */
@media (max-width: 1024px) {
  .config-panel {
    display: none;
  }

  .editor-area {
    flex: 1;
  }
}
</style>
