<template>
  <div class="alh">
    <!-- 第一行：搜索框 + 搜索 + 筛选（页面有其它搜索条件时才有）…… 新增按钮 -->
    <div class="alh-search">
      <n-input
        v-model:value="keyword"
        :placeholder="placeholder"
        clearable
        size="medium"
        @keyup.enter="emit('search')"
        @clear="emit('search')"
      >
        <template #prefix>
          <n-icon><Search /></n-icon>
        </template>
      </n-input>
      <n-button size="medium" @click="emit('search')">
        <template #icon>
          <n-icon :size="16"><Search /></n-icon>
        </template>
        搜索
      </n-button>
      <n-button
        v-if="$slots.filters"
        size="medium"
        class="alh-filter-btn"
        :class="{ 'is-active': expanded || activeFilters > 0 }"
        @click="expanded = !expanded"
      >
        <template #icon>
          <n-icon :size="16"><Filter /></n-icon>
        </template>
        筛选
        <span v-if="activeFilters > 0" class="alh-filter-count">{{ activeFilters }}</span>
      </n-button>
      <slot name="actions" />
    </div>

    <!-- 第二行（点「筛选」展开）：其它搜索条件 -->
    <div v-if="$slots.filters" v-show="expanded" class="alh-filters">
      <slot name="filters" />
    </div>

    <!-- 下一行：有状态页签时页签在左（下划线压在底线上）、总条数在右；无状态页签时总条数在左；底部一条 hairline 与列表分区 -->
    <div class="alh-sub">
      <div v-if="tabs.length" class="alh-tabs">
        <div
          v-for="item in tabs"
          :key="String(item.value)"
          :class="['alh-tab', { active: item.value === tab }]"
          @click="emit('tab-change', item.value)"
        >
          {{ item.label }}
        </div>
      </div>
      <div v-if="$slots.right" class="alh-sub-right">
        <slot name="right" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts" generic="T">
import { Search, Filter } from '@vicons/tabler'

/**
 * 创作者中心列表页共用的页头（文章 / 收藏夹 / 专辑 / 随笔专辑 / 随笔 / 时光小记）：
 * 第一行 = 搜索框 + 搜索 + 筛选（页面用 #filters 提供了其它搜索条件时才有）…… #actions（新增按钮），
 * 第二行 = #filters（其它搜索条件，默认收起，点「筛选」展开；有条件生效时按钮亮起并显示数量），
 * 下一行 = 状态页签（传 tabs 就有，下划线压在这一行的底线上）+ #right（总条数：有页签时靠右，无页签时靠左），底部一条 hairline 与列表分区。
 * v-model:keyword 双向绑定搜索框的关键字；回车、点「搜索」、点清除图标都会触发 search 事件
 * （页面在这里回到第 1 页重新查询）。
 * v-model:expanded 是筛选行的展开态；activeFilters 是生效中的筛选条件数。
 * 页签用 :tabs + :tab 传入，切换时触发 tab-change（页面在这里回到第 1 页重新查询）。
 * 尺寸约定：第一行的控件和新增按钮统一是中号（34px）；筛选行里的控件也用中号。
 * 总条数统一写成 <span class="total-count"> 放在 #right，样式在组件里（:slotted）；
 * 放进 #actions 的主色实心按钮背景会自动淡一档，页面不用另外写样式。
 * 新增按钮的文案只写动词（「新建」）——名词在总条数里已经有了。
 */
withDefaults(defineProps<{
  placeholder?: string
  /** 状态页签；传了才渲染 */
  tabs?: { label: string; value: T }[]
  /** 当前选中的页签值，用来高亮 */
  tab?: T
  /** 生效中的筛选条件数：大于 0 时「筛选」按钮亮起并显示数量 */
  activeFilters?: number
}>(), {
  activeFilters: 0,
  tabs: () => []
})

const emit = defineEmits<{
  search: []
  'tab-change': [value: T]
}>()

const keyword = defineModel<string>('keyword', { default: '' })
const expanded = defineModel<boolean>('expanded', { default: false })
</script>

<style scoped>
.alh {
  flex-shrink: 0;
}

.alh-search {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  /* 列表页根节点有 overflow: hidden，留出安全内边距防止 Naive 按钮点击波纹（外扩 5px）
     与输入框聚焦光环贴边被裁切；顶部 6px 也与左侧栏的 padding-top: 4px 视觉齐平 */
  padding: 6px 6px 0 2px;
}

.alh-search .n-input {
  flex: 1;
  min-width: 0;
  margin-right: var(--space-1);
}

.alh-search .n-button {
  flex-shrink: 0;
}

/* 「筛选」按钮：筛选行展开着、或有条件生效时亮起——浅蓝纸底 + 墨蓝字 + 同色细边框（与已选的筛选控件同一语言）。
   Naive 的主题变量挂在按钮根节点的 inline style 上，类选择器压不过，覆盖必须 !important */
.alh-filter-btn.is-active {
  --n-color: var(--color-primary-light) !important;
  --n-color-hover: var(--color-primary-light) !important;
  --n-color-pressed: var(--color-primary-light) !important;
  --n-color-focus: var(--color-primary-light) !important;
  --n-text-color: var(--color-primary) !important;
  --n-text-color-hover: var(--color-primary) !important;
  --n-text-color-pressed: var(--color-primary) !important;
  --n-text-color-focus: var(--color-primary) !important;
  --n-icon-color: var(--color-primary) !important;
  --n-icon-color-hover: var(--color-primary) !important;
  --n-icon-color-pressed: var(--color-primary) !important;
  --n-icon-color-focus: var(--color-primary) !important;
  --n-border: 1px solid color-mix(in srgb, var(--color-primary) 40%, transparent) !important;
  --n-border-hover: 1px solid color-mix(in srgb, var(--color-primary) 40%, transparent) !important;
  --n-border-pressed: 1px solid color-mix(in srgb, var(--color-primary) 40%, transparent) !important;
  --n-border-focus: 1px solid color-mix(in srgb, var(--color-primary) 40%, transparent) !important;
}

/* 生效中的条件数：按钮文字后面的小圆标 */
.alh-filter-count {
  min-width: 16px;
  height: 16px;
  margin-left: 4px;
  padding: 0 5px;
  border-radius: var(--radius-full);
  background: var(--color-primary);
  color: var(--color-paper);
  font-size: var(--text-2xs);
  line-height: 16px;
  text-align: center;
}

/* 第二行：其它搜索条件。收起时整行不占位；左右与搜索行保持同宽，避免控件聚焦环/重置按钮波纹贴边被裁 */
.alh-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-3);
  margin-bottom: var(--space-4);
  padding: 0 6px 0 2px;
}

.alh-sub {
  /* 这一行与底线之间的留白：页签要贴到线上时，用它把页签向下延伸到底线 */
  --alh-sub-pad: var(--space-3);

  display: flex;
  align-items: center;
  gap: var(--space-4);
  margin-top: var(--space-4);
  padding-bottom: var(--alh-sub-pad);
  border-bottom: 1px solid var(--color-border-light);
}

/* 状态页签：文字 + 选中下划线。页签贴着这一行的下沿再向下延伸到盖住底线（抵消那段留白 + 1px 线宽），
   下划线完全画在页签盒子里，页签横向滚动时不会被裁 */
.alh-tabs {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 24px;
  align-self: flex-end;
  margin-bottom: calc(var(--alh-sub-pad) * -1 - 1px);
}

/* 文字到线 12px、到上一行由筛选行的下外边距（或这一行的上外边距）提供 */
.alh-tab {
  position: relative;
  padding: 0 4px calc(var(--alh-sub-pad) + 1px);
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--transition-base);
}

.alh-tab:hover {
  color: var(--color-ink-light);
}

.alh-tab.active {
  color: var(--color-primary);
}

/* 选中下划线：2px 压在底线上（盖住那 1px hairline） */
.alh-tab.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: var(--color-primary);
  border-radius: 1px;
}

.alh-sub-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

/* 只有存在状态切换页签时总条数推到最右，无页签时自然靠左 */
.alh-tabs + .alh-sub-right {
  margin-left: auto;
}

/* 总条数：页面放在 #right 插槽里，样式统一在这里 */
:slotted(.total-count) {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  white-space: nowrap;
}

/* 新增按钮（#actions 里的主色实心按钮）：背景比主色淡一档——主色 85% 混页底色 15%，再淡白字就不够清楚了；
   悬停、按下沿用 Naive 自己的深色阶 */
:slotted(.n-button--primary-type) {
  --n-color: color-mix(in srgb, var(--color-primary) 85%, var(--color-page-bg)) !important;
}

@media (max-width: 768px) {
  /* 页签放不下时横向滚动，但不显示滚动条：滚动条会占掉行内高度、盖住贴线的下划线 */
  .alh-tabs {
    gap: 16px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .alh-tabs::-webkit-scrollbar {
    display: none;
  }
}

@media (max-width: 640px) {
  /* 窄屏：搜索框独占一行，按钮换到下一行（最左按钮也有 5px 点击波纹，左侧补齐 6px） */
  .alh-search {
    flex-wrap: wrap;
    row-gap: var(--space-2);
    padding-left: 6px;
  }

  .alh-search .n-input {
    flex: 1 1 100%;
    margin-right: 0;
  }
}
</style>
