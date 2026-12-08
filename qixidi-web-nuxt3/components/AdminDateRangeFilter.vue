<template>
  <n-date-picker
    v-model:formatted-value="range"
    class="admin-range-filter"
    :class="{ 'is-active': range !== null }"
    :size="size"
    type="daterange"
    value-format="yyyy-MM-dd"
    clearable
    close-on-select
    :actions="null"
  />
</template>

<script setup lang="ts">
/**
 * 创作者中心列表页的「时间范围」筛选框（文章 / 时光小记 / 随笔共用）。
 * v-model 是 ['yyyy-MM-dd', 'yyyy-MM-dd'] 或 null：绑定的必须是格式化值（v-model:formatted-value）——
 * n-date-picker 默认的 v-model:value 给的是时间戳。
 * 选中起止两天即生效并收起面板（日期范围默认要再点「确认」），操作条因此不需要。
 * 宽度由使用方的 class 决定（已选时要完整放下两个 yyyy-MM-dd + 清除图标）。
 */
withDefaults(defineProps<{
  size?: 'medium' | 'large'
}>(), {
  size: 'medium'
})

const range = defineModel<[string, string] | null>({ default: null })
</script>

<style scoped>
/* 作为工具栏里的 flex 子项不参与收缩：宽度由使用方决定，挤窄会把日期截断 */
.admin-range-filter {
  /* 两个日期中间「→」的颜色（用户指定的固定值，未选、已选、浅色深色都用它） */
  --range-separator-color: #bdc3c7;

  flex-shrink: 0;
}

/* 与搜索框同样带边框的选择框——未选是灰字，已选是浅蓝纸底 + 墨蓝字 + 同色细边框（与侧栏菜单选中同一语言）。
   Naive 的主题变量挂在内层 .n-input 的 inline style 上，类选择器压不过，覆盖必须 !important */
.admin-range-filter :deep(.n-input) {
  --n-text-color: var(--color-ink) !important;
  --n-placeholder-color: var(--color-ink-muted) !important;
  --n-icon-color: var(--color-ink-muted) !important;
  --n-clear-color: var(--color-ink-muted) !important;
}

/* 两个日期中间的箭头：Naive 默认让它跟图标色（--n-icon-color）一样深，这里固定成浅灰，只作分隔不抢眼。
   箭头画在分隔符里的图标节点（.n-base-icon）上，Naive 给这个节点单独设了 color——只改分隔符本身（.n-input__separator）不会生效；
   Naive 自己的选择器是 .n-input.n-input--pair .n-input__separator .n-base-icon，要带上同级类名才压得过 */
.admin-range-filter :deep(.n-input.n-input--pair .n-input__separator),
.admin-range-filter :deep(.n-input.n-input--pair .n-input__separator .n-base-icon) {
  color: var(--range-separator-color);
}

.admin-range-filter.is-active :deep(.n-input) {
  --n-color: var(--color-primary-light) !important;
  --n-color-active: var(--color-primary-light) !important;
  --n-color-focus: var(--color-primary-light) !important; /* 选完日期后面板收起，输入框仍持有焦点 */
  --n-text-color: var(--color-primary) !important;
  --n-placeholder-color: var(--color-primary) !important;
  --n-icon-color: var(--color-primary) !important;
  --n-clear-color: var(--color-primary) !important;
  --n-border: 1px solid color-mix(in srgb, var(--color-primary) 40%, transparent) !important;
}

/* 已选文案画在 input 上：input 不继承字重，Naive 的 --n-font-weight 对它不生效，字重直接给 */
.admin-range-filter.is-active :deep(.n-input__input-el) {
  font-weight: 500;
}
</style>
