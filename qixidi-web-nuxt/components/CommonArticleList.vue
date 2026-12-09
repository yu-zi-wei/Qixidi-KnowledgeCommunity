<template>
  <div ref="scrollAreaRef" class="cal-scroll">
    <!-- 空状态 -->
    <div v-if="!articleList.length" class="cal-empty">
      <CommonEmptyState :description="emptyText" />
    </div>

    <div v-else class="cal-list">
      <article
        v-for="(article, index) in articleList"
        :key="article.id + '-' + index"
        class="cal-row"
      >
        <!-- 标题 + 摘要：整块可点 -->
        <NuxtLink :to="`/articles/${article.id}`" class="cal-main" @click="handleClick">
          <h3 class="cal-title">
            {{ article.articleTitle }}
            <ArticleTypeBadge :type="article.type" class="cal-type" />
          </h3>
          <p v-if="article.articleAbstract" class="cal-excerpt">{{ article.articleAbstract }}</p>
        </NuxtLink>

        <!-- 元信息：作者、时间、分类在左，互动数据靠右 -->
        <div class="cal-meta">
          <NuxtLink
            v-if="article.userId"
            :to="`/user-home/article/${article.userId}`"
            target="_blank"
            class="cal-author"
          >
            <img v-if="article.avatar" :src="article.avatar" alt="" class="cal-avatar" loading="lazy" decoding="async" />
            <span>{{ article.nickname || article.username }}</span>
          </NuxtLink>
          <span v-if="article.createTime" class="cal-time" :title="getFullDateTime(article.createTime)">
            {{ formatTime(article.createTime) }}
          </span>
          <span v-if="article.groupingName" class="cal-category">
            <Folder class="cal-category-icon" />
            {{ article.groupingName }}
          </span>
          <div class="cal-stats">
            <span class="cal-stat">
              <Eye class="cal-stat-icon" />
              {{ article.numberTimes || 0 }}
            </span>
            <span class="cal-stat">
              <ThumbUp class="cal-stat-icon" />
              {{ article.likeTimes || 0 }}
            </span>
            <span class="cal-stat">
              <MessageCircle class="cal-stat-icon" />
              {{ article.commentTimes || 0 }}
            </span>
          </div>
        </div>

        <!-- 封面缩略图：右列跨两行，与主链接同目标；无封面不渲染（标题左缘始终对齐） -->
        <NuxtLink
          v-if="article.articleCover && !hideCover"
          :to="`/articles/${article.id}`"
          class="cal-cover"
          @click="handleClick"
        >
          <img
            :src="article.articleCover"
            :alt="article.articleTitle"
            class="cal-cover-img"
            loading="lazy"
            @error="onCoverError"
          >
        </NuxtLink>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Folder, Eye, ThumbUp, MessageCircle } from '@vicons/tabler'
import { formatTime, getFullDateTime } from '~/utils/formatTime'

/**
 * 分页文章列表（收藏夹 / 专栏 / 标签详情页、个人主页的文章与点赞页签共用）。
 * 外层需是定高的纵向 flex 容器：列表区自己滚动（flex: 1 + overflow），滚动位置可通过 restoreScroll 恢复。
 */
const props = withDefaults(defineProps<{
  articleList: any[]
  hideCover?: boolean
  emptyText?: string
}>(), {
  hideCover: false,
  emptyText: '暂无文章'
})

const emit = defineEmits<{
  'save-state': [scrollTop: number]
}>()

const scrollAreaRef = ref<HTMLElement | null>(null)

// 进入文章前由外层保存当前滚动位置（返回时恢复）
const handleClick = () => {
  if (import.meta.client) {
    emit('save-state', scrollAreaRef.value?.scrollTop || 0)
  }
}

const restoreScroll = (scrollTop: number) => {
  nextTick(() => {
    if (scrollAreaRef.value) scrollAreaRef.value.scrollTop = scrollTop
  })
}

// 封面加载失败时整块隐藏（裂图占位比缺图更难看）
const onCoverError = (e: Event) => {
  const link = (e.target as HTMLImageElement).parentElement
  if (link) link.style.display = 'none'
}

defineExpose({ restoreScroll, scrollAreaRef })
</script>

<style scoped>
/* 列表区：透明行 + hairline 分行（与首页文章列表同一种行式），hover 墨色浸染 */
.cal-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.cal-scroll::-webkit-scrollbar {
  width: 4px;
}

.cal-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.cal-scroll::-webkit-scrollbar-thumb {
  background: var(--color-border);
  border-radius: var(--radius-full);
}

.cal-scroll::-webkit-scrollbar-thumb:hover {
  background: var(--color-ink-faint);
}

.cal-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
}

.cal-list {
  display: flex;
  flex-direction: column;
}

.cal-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: var(--space-5);
  align-items: center;
  padding: var(--space-4);
  transition: background-color var(--transition-base);
}

.cal-row + .cal-row {
  border-top: 1px solid var(--color-border);
}

.cal-row:hover {
  background: color-mix(in srgb, var(--color-ink) 4%, transparent);
}

.cal-main {
  grid-column: 1;
  display: block;
  min-width: 0;
  text-decoration: none;
}

.cal-title {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 600;
  line-height: 1.5;
  color: var(--color-ink);
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: color var(--transition-fast);
}

.cal-type {
  --type-badge-shift: 0.15em;
  margin-left: 4px;
}

.cal-row:hover .cal-title {
  color: var(--color-primary);
}

/* 摘要：只展示一行（2026-12-08 用户定版：原先两行） */
.cal-excerpt {
  margin: var(--space-1) 0 0;
  font-size: var(--text-sm);
  line-height: var(--leading-normal);
  color: var(--color-ink-muted);
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.cal-meta {
  grid-column: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-3);
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
}

.cal-author {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  text-decoration: none;
  color: var(--color-ink-light);
  font-weight: 500;
  transition: color var(--transition-fast);
}

.cal-author:hover {
  color: var(--color-primary);
}

.cal-avatar {
  width: 18px;
  height: 18px;
  border-radius: var(--radius-full);
  object-fit: cover;
  background: var(--color-surface-dim);
}

/* 分类：与首页列表一致，浅色文字 + 文件夹图标，不用标签底色 */
.cal-category {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.cal-category-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.cal-stats {
  display: flex;
  gap: var(--space-4);
  margin-left: auto;
}

.cal-stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-variant-numeric: tabular-nums;
}

.cal-stat-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

/* 封面缩略图：右列跨两行 */
.cal-cover {
  grid-column: 2;
  grid-row: 1 / 3;
  display: block;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--color-surface-dim);
}

.cal-cover-img {
  display: block;
  width: 132px;
  height: 88px;
  object-fit: cover;
  transition: transform var(--transition-slow);
}

.cal-row:hover .cal-cover-img {
  transform: scale(1.04);
}

/* 深色模式压暗封面，避免过曝图在暗底上眩光 */
:root.dark .cal-cover-img {
  filter: brightness(0.85);
}

@media (max-width: 640px) {
  .cal-row {
    padding: var(--space-4) var(--space-3);
    column-gap: var(--space-3);
  }

  /* 手机上封面更小 */
  .cal-cover-img {
    width: 92px;
    height: 62px;
  }

  .cal-stats {
    gap: var(--space-3);
  }
}
</style>
