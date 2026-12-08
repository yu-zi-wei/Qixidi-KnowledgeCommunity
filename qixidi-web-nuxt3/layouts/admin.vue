<template>
  <div class="layout-admin">
    <div class="admin-body">
      <aside class="admin-sidebar">
        <!-- 返回首页按钮 -->
        <div class="sidebar-header">
          <n-button quaternary class="back-home-btn" @click="goHome">
            <template #icon>
              <n-icon><Home /></n-icon>
            </template>
            返回首页
          </n-button>
        </div>

        <div class="sidebar-user" v-if="authStore.user">
          <n-avatar
            round
            :size="44"
            :src="authStore.user.avatar || '/images/default-avatar.svg'"
          />
          <div class="sidebar-user-info">
            <div class="sidebar-user-name">{{ authStore.user.nickname }}</div>
            <div class="sidebar-user-meta"><UserRoleBadge /><span v-if="authStore.user.occupation" class="sidebar-user-desc" :title="authStore.user.occupation">{{ authStore.user.occupation }}</span></div>
          </div>
        </div>
        <n-menu
          class="admin-menu"
          :value="activeMenu"
          :options="menuOptions"
          :root-indent="20"
          :default-expanded-keys="defaultExpandedKeys"
          @update:value="handleMenuSelect"
        />
        <div v-if="!authStore.isCreator" class="sidebar-apply">
          <n-button type="primary" block round @click="handleApply">
            申请成为创作者
          </n-button>
        </div>
      </aside>
      <main class="admin-content">
        <slot />
      </main>
    </div>
    <CreatorApplyDialog />
  </div>
</template>

<script setup lang="ts">
import { computed, h } from 'vue'
import { Home } from '@vicons/tabler'
import type { MenuOption } from 'naive-ui'
import type { Sidebar } from '~/types'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { getList: getSidebarList } = useSidebarApi()

// 未登录重定向到首页
if (!authStore.isLoggedIn) {
  await navigateTo('/')
}

const activeMenu = computed(() => route.path)

// 获取后台侧边栏菜单（type=2 表示后台管理）
const { data: sidebarData } = await useAsyncData(
  'admin-sidebar',
  () => getSidebarList(2, 0)
)

// 将 SVG 字符串转换为组件
const createIconComponent = (svgString: string) => {
  return () => h('div', {
    class: 'sidebar-icon',
    innerHTML: svgString
  })
}

// 菜单 key：分组父级的 route 是占位符 "-"（truthy，|| 兜底走不到），多个分组共用同一 key
// 会导致 n-menu 折叠联动，分组一律用唯一 id；叶子节点用 route 供 :value 高亮匹配
const getMenuKey = (item: Sidebar): string => {
  return item.levelList?.length ? `menu-${item.id}` : (item.route || `menu-${item.id}`)
}

// 递归获取所有父级菜单的 key（用于默认展开）
const getParentKeys = (items: Sidebar[]): string[] => {
  const keys: string[] = []
  items.forEach((item) => {
    if (item.levelList && item.levelList.length > 0) {
      keys.push(getMenuKey(item))
    }
  })
  return keys
}

// 递归构建菜单选项
const buildMenuOptions = (items: Sidebar[]): MenuOption[] => {
  return items.map((item) => {
    const menuItem: MenuOption = {
      label: item.sidebarName,
      key: getMenuKey(item),
      icon: item.sidebarIcon ? createIconComponent(item.sidebarIcon) : undefined
    }

    // 有子菜单
    if (item.levelList && item.levelList.length > 0) {
      menuItem.children = buildMenuOptions(item.levelList)
    }

    return menuItem
  })
}

// 默认展开的菜单 keys
const defaultExpandedKeys = computed<string[]>(() => {
  if (!sidebarData.value || sidebarData.value.length === 0) {
    return []
  }
  return getParentKeys(sidebarData.value)
})

// 菜单选项
const menuOptions = computed<MenuOption[]>(() => {
  if (!sidebarData.value || sidebarData.value.length === 0) {
    return []
  }
  return buildMenuOptions(sidebarData.value)
})

const handleMenuSelect = (key: string) => {
  if (key.startsWith('/')) {
    navigateTo(key)
  }
}

// 根据当前路由匹配侧边栏菜单名称，设置页面标题：菜单名称-创作者中心-栖息地
const currentMenuLabel = computed(() => {
  const path = route.path
  const findLabel = (items: Sidebar[]): string | undefined => {
    for (const item of items) {
      if (item.route === path) return item.sidebarName
      if (item.levelList?.length) {
        const found = findLabel(item.levelList)
        if (found) return found
      }
    }
  }
  if (sidebarData.value) {
    const label = findLabel(sidebarData.value)
    return label ? `${label}-创作者中心` : '创作者中心'
  }
  return '创作者中心'
})

useHead(() => ({
  title: currentMenuLabel.value,
  titleTemplate: '%s - 栖息地'
}))

// 返回首页
const goHome = () => {
  router.push('/')
}

const handleApply = () => {
  const creatorApplyStore = useCreatorApplyStore()
  creatorApplyStore.show()
}
</script>

<style scoped>
.layout-admin {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--color-surface-warm);
  overflow: hidden;
}

.admin-body {
  flex: 1;
  display: flex;
  width: 100%;
  max-width: var(--max-width);
  margin: 0 auto;
  padding: 24px;
  gap: 24px;
  min-height: 0;
  overflow: hidden;
}

.admin-sidebar {
  width: 220px;
  flex-shrink: 0;
  /* 整个创作者中心一张白纸：侧栏不铺卡片底，靠右侧 hairline 与内容分栏（与门户用户主页侧栏同语言） */
  padding: 4px 20px 16px 0;
  border-right: 1px solid var(--color-border-light);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--color-border-light);
  margin-bottom: 12px;
}

.back-home-btn {
  width: 100%;
  justify-content: flex-start;
  color: var(--color-ink-muted);
  /* 悬停底色的圆角：Naive 默认走全局 4px，放在侧栏顶部偏方，单独放大 */
  border-radius: 10px;
  transition: color var(--transition-base);
}

.back-home-btn:hover {
  color: var(--color-primary);
}

.sidebar-user {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 8px 16px;
  border-bottom: 1px solid var(--color-border-light);
  margin-bottom: 12px;
}

.sidebar-user-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-ink);
}

.sidebar-user-info {
  flex: 1;
  min-width: 0; /* flex 子项默认 min-width:auto，不断链职业省略号不生效 */
}

.sidebar-user-desc {
  font-size: 13px;
  color: var(--color-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap; /* 职业只占一行，宽度不够省略号截断 */
}

.sidebar-user-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  min-width: 0;
}

/* 角色徽章经 n-tooltip 渲染，固定不被压缩 */
.sidebar-user-meta :deep(.user-role-badge) {
  flex-shrink: 0;
}

.admin-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  /* 内容区整体可滚：自管滚动的页面（height:100%+内部滚动）不受影响，
     文档流页面（反馈、工作台）超出视口时不再被裁掉 */
  overflow-x: hidden;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  /* 右侧留白：滚动条贴着内容区右缘，内容直接顶到滚动条上显得挤 */
  padding-right: var(--space-4);
}

/* 内容区滚动条：细而淡，hover 不加深、不变粗（全站默认是 16px 轨道 / 8px 滑块且 hover 加深，放在这里偏重）。
   两侧各 3px 透明边把可见滑块收细到 4px，点击热区仍是整条 10px；
   这条选择器的优先级高于全站的 ::-webkit-scrollbar-thumb:hover，所以悬停时颜色也保持不变 */
.admin-content::-webkit-scrollbar {
  width: 10px;
}

.admin-content::-webkit-scrollbar-thumb {
  border: 3px solid transparent;
  border-radius: var(--radius-full);
  background: color-mix(in srgb, var(--color-ink-faint) 60%, transparent);
  background-clip: padding-box;
}

.sidebar-icon {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sidebar-icon :deep(svg) {
  width: 18px;
  height: 18px;
}

/* 菜单选中/悬停态对齐门户书签语言（选中 = 浅蓝纸底 + 墨蓝字，悬停 = 墨色浸染）。
   Naive 把这些主题变量写在菜单根节点的 inline style 上，类选择器压不过——覆盖必须 !important
   （实测经 :style 追加同名变量不生效，仍是 Naive 默认值） */
.admin-menu {
  --n-item-color-active: var(--color-primary-light) !important;
  --n-item-color-active-hover: var(--color-primary-light) !important;
  --n-item-color-hover: color-mix(in srgb, var(--color-ink) 4%, transparent) !important;
  --n-item-text-color-active: var(--color-primary) !important;
  --n-item-text-color-active-hover: var(--color-primary) !important;
  --n-item-icon-color-active: var(--color-primary) !important;
  --n-item-icon-color-active-hover: var(--color-primary) !important;
  --n-arrow-color-active: var(--color-primary) !important;
  --n-arrow-color-active-hover: var(--color-primary) !important;
}

/* 选中项字重与门户书签 tab 激活态一致 */
.admin-sidebar :deep(.n-menu-item-content--selected .n-menu-item-content-header) {
  font-weight: 500;
}

/* 菜单图标是后台配置的彩色 SVG：默认即保持原色（不去色压灰），选中态只靠底色与文字色区分 */

.sidebar-apply {
  margin-top: auto;
  padding-top: 16px;
}

/* 响应式 */
@media (max-width: 768px) {
  .admin-body {
    padding: 16px;
  }

  .admin-sidebar {
    width: 200px;
  }
}
</style>
