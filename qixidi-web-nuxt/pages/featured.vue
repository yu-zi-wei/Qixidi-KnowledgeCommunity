<template>
  <div>
    <h1 class="sr-only">精选文章</h1>
    <div v-if="articles.length === 0 && !loadingMore" class="empty-state">
      <p>暂无文章</p>
    </div>

    <ArticleList
      v-show="articles.length > 0"
      :articles="articles"
      :loading="loadingMore"
      :no-more="noMore"
      @load-more="loadMore"
    />
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  showTabBar: true,
  sidebar: 'home'
})

useHead({ bodyAttrs: { class: 'page-home' } })
useSeo({ title: '精选', description: '栖息地的精选文章。' })

const route = useRoute()
const articleApi = useArticleApi()
const labelStore = useLabelStore()

const labelList = computed(() => labelStore.labelList)

// 确保标签列表已加载（客户端）
if (import.meta.client && !labelStore.loaded) {
  await labelStore.fetchLabelList()
}

// Store key：根据 groupingId 动态生成，不同分类的数据分开存储
const storeKey = computed(() => {
  const groupingId = route.query.groupingId as string | undefined
  return groupingId ? `featured-group-${groupingId}` : 'featured'
})

// 使用无限滚动 Hook
const { articles, loadingMore, noMore, loadMore } = useInfiniteScroll({
  fetchFn: (page) => {
    const groupingId = route.query.groupingId
    if (groupingId) {
      // 按分类筛选
      return articleApi.getSortList({
        pageNum: page,
        pageSize: 10,
        createTime: 1,
        sortType: 1,
        groupingId: Number(groupingId)
      })
    }
    // 默认精选
    return articleApi.getRecommendList(page, 10)
  },
  storeKey: storeKey.value
})
</script>

<style scoped>
.empty-state {
  text-align: center;
  padding: 60px var(--space-5);
  color: var(--color-ink-muted);
}

.empty-state p {
  font-size: var(--text-sm);
  margin: 0;
}
</style>
