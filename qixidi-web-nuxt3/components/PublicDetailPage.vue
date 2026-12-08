<template>
  <div class="pdp">
    <div class="pdp-topbar">
      <button type="button" class="pdp-back" @click="goBack">
        <n-icon size="16"><ArrowLeft /></n-icon>
        返回
      </button>
    </div>

    <!-- 详情不存在 / 加载失败 -->
    <div v-if="error" class="pdp-state">
      <CommonEmptyState :description="`该${kind}可能已被删除或不存在`">
        <n-button @click="navigateTo('/')">返回首页</n-button>
      </CommonEmptyState>
    </div>

    <template v-else>
      <!-- 头部：封面（或图标）+ 小标 / 名称 / 简介 / 元信息 -->
      <header class="pdp-header">
        <div class="pdp-cover">
          <img v-if="cover" :src="cover" :alt="name" />
          <slot v-else name="cover-icon" />
        </div>
        <div class="pdp-head-main">
          <p class="pdp-kind">{{ kind }}</p>
          <h1 class="pdp-name">{{ name }}</h1>
          <p v-if="showDescription" class="pdp-desc">{{ description }}</p>
          <div class="pdp-meta">
            <!-- 作者：链接到个人主页 -->
            <NuxtLink v-if="owner" :to="owner.link" class="pdp-owner">
              <img v-if="owner.avatar" :src="owner.avatar" alt="" class="pdp-owner-avatar" />
              <span v-else class="pdp-owner-avatar is-placeholder">
                <n-icon><User /></n-icon>
              </span>
              <span>{{ owner.name }}</span>
            </NuxtLink>
            <span
              v-for="item in metaItems"
              :key="item.text"
              class="pdp-meta-item"
              :title="item.title"
            >{{ item.text }}</span>
          </div>
        </div>
        <div v-if="$slots.actions" class="pdp-actions">
          <slot name="actions" />
        </div>
      </header>

      <!-- 列表标题 + 搜索 -->
      <div class="pdp-section">
        <h2 class="pdp-section-title">{{ sectionTitle }}</h2>
        <n-input
          v-model:value="search"
          class="pdp-search"
          :placeholder="searchPlaceholder"
          clearable
          size="medium"
        >
          <template #prefix>
            <n-icon><Search /></n-icon>
          </template>
        </n-input>
      </div>

      <!-- 列表区：页面本身不滚动，列表在这里面滚 -->
      <div class="pdp-body">
        <slot />
      </div>

      <!-- 分页 -->
      <div v-if="articleTotal > pageSize" class="pdp-pagination">
        <n-pagination
          :page="currentPage"
          :item-count="articleTotal"
          :page-size="pageSize"
          :page-slot="5"
          size="small"
          @update:page="handlePageChange"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, Search, User } from '@vicons/tabler'

/**
 * 公开详情页（收藏夹 / 专栏 / 标签）共用的页面骨架：返回、头部信息、列表标题 + 搜索、列表区、分页。
 * 独立页（无站点导航）：整页不滚动，头部与分页固定，列表在默认插槽里滚动。
 */
const props = withDefaults(defineProps<{
  kind: string                                   // 头部小标：收藏夹 / 专栏 / 标签
  name?: string
  description?: string
  cover?: string                                 // 封面图地址；没有时显示 cover-icon 插槽里的图标
  owner?: { name: string; avatar?: string; link: string }  // 作者（标签没有作者，不传）
  metaItems?: { text: string; title?: string }[] // 头部元信息（篇数、时间等纯文本项）
  sectionTitle: string                           // 列表区标题
  searchPlaceholder?: string
  articleTotal: number
  pageSize: number
  currentPage: number
  error?: boolean                                // 详情不存在或加载失败
}>(), {
  name: undefined,
  description: undefined,
  cover: undefined,
  owner: undefined,
  metaItems: () => [],
  searchPlaceholder: '搜索文章标题',
  error: false
})

const search = defineModel<string>('search', { default: '' })

const emit = defineEmits<{
  'page-change': [page: number]
}>()

// 简介与名称相同（或为空）时不重复显示
const showDescription = computed(() => {
  const description = (props.description || '').trim()
  return description !== '' && description !== (props.name || '').trim()
})

const router = useRouter()

// 有上一页就退回去；直接打开（分享链接、新标签页）没有上一页则回首页
const goBack = () => {
  if (import.meta.client && window.history.length > 1) router.back()
  else navigateTo('/')
}

const handlePageChange = (page: number) => {
  emit('page-change', page)
}
</script>

<style scoped>
/* 一张白纸：整列透明，层次只来自字号对比与 hairline */
.pdp {
  height: 100vh;
  width: 800px;
  max-width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  background: var(--color-page-bg);
}

.pdp-topbar {
  flex-shrink: 0;
  padding: var(--space-4) var(--space-4) 0;
}

.pdp-back {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  margin-left: calc(var(--space-2) * -1);
  padding: var(--space-1) var(--space-2);
  border: none;
  border-radius: var(--radius-md);
  background: none;
  cursor: pointer;
  font-family: inherit;
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  transition: color var(--transition-fast), background-color var(--transition-fast);
}

.pdp-back:hover {
  color: var(--color-primary);
  background: color-mix(in srgb, var(--color-ink) 4%, transparent);
}

.pdp-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 头部：封面 / 图标方块在左，文字在右 */
.pdp-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--space-5);
  padding: var(--space-3) var(--space-4) var(--space-5);
  border-bottom: 1px solid var(--color-border-light);
}

.pdp-cover {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 88px;
  height: 88px;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--color-surface-dim);
  color: var(--color-ink-muted);
}

.pdp-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pdp-head-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.pdp-kind {
  margin: 0;
  font-size: var(--text-xs);
  letter-spacing: 0.08em;
  color: var(--color-ink-muted);
}

.pdp-name {
  margin: var(--space-1) 0 0;
  font-size: var(--text-3xl);
  font-weight: 700;
  line-height: var(--leading-tight);
  letter-spacing: -0.01em;
  color: var(--color-ink);
  overflow-wrap: anywhere;
}

.pdp-desc {
  margin: var(--space-1) 0 0;
  font-size: var(--text-sm);
  line-height: var(--leading-relaxed);
  color: var(--color-ink-light);
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.pdp-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-2);
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
}

/* 分隔点跟着自己的那一项走：换行时不会孤零零留在上一行行尾 */
.pdp-meta > :not(:first-child)::before {
  content: '·';
  margin-right: var(--space-2);
  color: var(--color-ink-faint);
}

.pdp-meta-item {
  display: inline-flex;
  align-items: center;
}

.pdp-owner {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  font-weight: 500;
  color: var(--color-ink-light);
  text-decoration: none;
  transition: color var(--transition-fast);
}

.pdp-owner:hover {
  color: var(--color-primary);
}

.pdp-owner-avatar {
  width: 20px;
  height: 20px;
  border-radius: var(--radius-full);
  object-fit: cover;
  background: var(--color-surface-dim);
}

.pdp-owner-avatar.is-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-ink-muted);
}

.pdp-actions {
  flex-shrink: 0;
  align-self: flex-start;
}

/* 列表标题 + 搜索 */
.pdp-section {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-4) var(--space-3);
}

.pdp-section-title {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-ink);
  white-space: nowrap;
}

.pdp-search {
  width: 240px;
}

.pdp-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.pdp-pagination {
  flex-shrink: 0;
  display: flex;
  justify-content: center;
  padding: var(--space-3) var(--space-4) var(--space-4);
  border-top: 1px solid var(--color-border-light);
}

@media (max-width: 640px) {
  .pdp-header {
    gap: var(--space-4);
  }

  .pdp-cover {
    width: 72px;
    height: 72px;
  }

  .pdp-name {
    font-size: var(--text-2xl);
  }

  /* 窄屏：搜索框独占一行 */
  .pdp-section {
    flex-wrap: wrap;
  }

  .pdp-search {
    width: 100%;
  }
}
</style>
