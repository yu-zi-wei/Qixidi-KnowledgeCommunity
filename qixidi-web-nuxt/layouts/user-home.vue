<template>
  <div class="user-home-page">
    <div class="user-home-container">
      <div class="user-home-layout">
        <!-- 左侧 -->
        <div class="user-home-left">
          <!-- 用户信息头部 + 菜单（合为一个卡片） -->
          <div class="user-header-card" v-if="userInfo">
            <div class="user-header-body">
              <NuxtLink to="/" class="back-home-link">
                <n-icon size="14"><ArrowLeft /></n-icon>
                主页
              </NuxtLink>
              <div class="user-avatar-wrap">
                <img v-if="userInfo.avatar" :src="userInfo.avatar" :alt="userInfo.nickname || userInfo.username" class="user-home-avatar" />
                <div v-else class="user-avatar user-avatar-placeholder">
                  <n-icon size="36"><User /></n-icon>
                </div>
                <span class="owner-badge" v-if="isOwner">本人</span>
              </div>
              <div class="user-main">
                <h1 class="user-nickname">
                  {{ userInfo.nickname || userInfo.username }}
                  <UserRoleBadge :role-id="userInfo.roleId" />
                </h1>
                <p class="user-introduce" v-if="userInfo.introduce">{{ userInfo.introduce }}</p>
                <div class="user-meta">
                  <span v-if="userInfo.occupation" class="meta-tag">
                    <n-icon size="12"><Briefcase /></n-icon>{{ userInfo.occupation }}
                  </span>
                  <span v-if="userInfo.company" class="meta-tag tag-amber">
                    <n-icon size="12"><Building /></n-icon>{{ userInfo.company }}
                  </span>
                  <a
                    v-if="userInfo.homepage"
                    :href="normalizeUrl(userInfo.homepage)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="meta-tag tag-green meta-link"
                    :title="userInfo.homepage"
                    @click.stop
                  >
                    <n-icon size="12"><Link /></n-icon>{{ urlHost(userInfo.homepage) }}
                  </a>
                  <span v-if="userInfo.location" class="meta-tag tag-teal">
                    <n-icon size="12"><MapPin /></n-icon>{{ userInfo.location }}
                  </span>
                  <span v-if="userInfo.createTime" class="meta-tag tag-gray" :title="getFullDateTime(userInfo.createTime)">
                    <n-icon size="12"><Calendar /></n-icon>
                    {{ userInfo.createTime ? userInfo.createTime.substring(0, 10) : '' }}
                  </span>
                </div>
              </div>
              <div class="user-header-actions">
                <n-button
                  v-if="isOwner"
                  size="small"
                  @click="navigateTo('/settings')"
                >
                  个人信息设置
                </n-button>
                <template v-if="!isOwner">
                  <n-button
                    :type="userInfo.isFollow ? 'tertiary' : 'primary'"
                    size="small"
                    round
                    :loading="followLoading"
                    @click="handleFollow"
                  >
                    {{ userInfo.isFollow ? '已关注' : '+ 关注' }}
                  </n-button>
                  <n-button
                    size="small"
                    round
                    :loading="pmLoading"
                    @click="handlePrivateMsg"
                  >
                    私信
                  </n-button>
                </template>
              </div>
            </div>
            <!-- 统计数据 -->
            <div class="user-stats-row" v-if="userInfo">
              <div class="user-stat">
                <span class="user-stat-val">{{ userInfo.articleCount || 0 }}</span>
                <span class="user-stat-label">文章</span>
              </div>
              <div class="user-stat">
                <span class="user-stat-val">{{ userInfo.dictumCount || 0 }}</span>
                <span class="user-stat-label">随笔</span>
              </div>
              <div class="user-stat">
                <span class="user-stat-val">{{ userInfo.timeNotesCount || 0 }}</span>
                <span class="user-stat-label">小记</span>
              </div>
              <div class="user-stat">
                <span class="user-stat-val">{{ userInfo.albumCount || 0 }}</span>
                <span class="user-stat-label">专辑</span>
              </div>
              <div class="user-stat">
                <span class="user-stat-val">{{ userInfo.specialColumnCount || 0 }}</span>
                <span class="user-stat-label">专栏</span>
              </div>
              <div class="user-stat">
                <span class="user-stat-val">{{ userInfo.fansFollowCount || 0 }}</span>
                <span class="user-stat-label">关注者</span>
              </div>
            </div>

            <!-- 菜单合并进头部卡片 -->
            <div class="user-menu" v-if="menuList.length">
              <NuxtLink
                v-for="menu in menuList"
                :key="menu.id"
                :to="`${menu.route}/${uid}`"
                class="menu-item"
                :class="{ active: isMenuActive(menu.route) }"
              >
                {{ menu.navigationName }}
              </NuxtLink>
            </div>
          </div>

          <!-- 内容区域（可滚动） -->
          <div class="user-content">
            <slot />
          </div>
        </div>

        <!-- 右侧 -->
        <div class="user-home-right">
          <div class="stats-card" v-if="userInfo">
            <h3 class="stats-title">数据统计</h3>
            <div class="stats-grid">
              <div class="profile-stat">
                <span class="stat-value">{{ userInfo.articleCount || 0 }}</span>
                <span class="stat-label">文章</span>
              </div>
              <div class="profile-stat">
                <span class="stat-value">{{ userInfo.dictumCount || 0 }}</span>
                <span class="stat-label">随笔</span>
              </div>
              <div class="profile-stat">
                <span class="stat-value">{{ userInfo.timeNotesCount || 0 }}</span>
                <span class="stat-label">小记</span>
              </div>
              <div class="profile-stat">
                <span class="stat-value">{{ userInfo.albumCount || 0 }}</span>
                <span class="stat-label">专辑</span>
              </div>
              <div class="profile-stat">
                <span class="stat-value">{{ userInfo.specialColumnCount || 0 }}</span>
                <span class="stat-label">专栏</span>
              </div>
              <div class="profile-stat">
                <span class="stat-value">{{ userInfo.fansFollowCount || 0 }}</span>
                <span class="stat-label">关注者</span>
              </div>
              <div class="profile-stat">
                <span class="stat-value">{{ userInfo.fansFabulousCount || 0 }}</span>
                <span class="stat-label">获赞</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, User, Briefcase, MapPin, Calendar, Building, Link } from '@vicons/tabler'

// 个人主页地址兜底补协议（用户可能只填了域名）
const normalizeUrl = (url: string) => /^https?:\/\//i.test(url) ? url : `https://${url}`
const urlHost = (url: string) => {
  try {
    return new URL(normalizeUrl(url)).hostname
  } catch {
    return url.length > 24 ? `${url.slice(0, 24)}…` : url
  }
}

const route = useRoute()
const authStore = useAuthStore()
const specialDetailApi = useSpecialDetailApi()
const navigationApi = useNavigationApi()

// 布局自己认的 uid 和当前路径：只在「还在个人主页里」时跟着路由走。
// 离开个人主页去首页时，首页没有异步 setup，它一就绪 useRoute() 就切到了新地址（uid 变空），
// 而首页布局的导航栏、侧栏还在等接口，这个旧布局会继续留在屏幕上直到它们加载完。
// 期间如果照着新路由重取用户信息，会查到一个不存在的用户，头部卡片先消失、列表上跳，然后才跳走。
// 所以路由上的 uid 变空时保持原值不动，等新布局就绪后整体卸载
const uid = ref(route.params.uid as string)
const currentPath = ref(route.path)

const isOwner = computed(() => authStore.user?.uuid && authStore.user.uuid === uid.value)

// --- 用户信息（SSR） ---
const { data: userInfo, refresh: refreshUserInfo } = await useAsyncData(
  `user-home-info-${uid.value}`,
  () => specialDetailApi.getUserInfo(uid.value),
  // deep：关注后要直接改它里面的 isFollow；Nuxt 4 起 data 默认是 shallowRef，深层写入不触发更新
  { deep: true }
)

// 路由变化且还在个人主页里：同步当前路径（菜单高亮、页面标题）；换了用户再重取用户信息
watch([() => route.params.uid, () => route.path], ([nextUid, nextPath]) => {
  if (!nextUid) return
  const uidChanged = nextUid !== uid.value
  currentPath.value = nextPath
  uid.value = nextUid as string
  if (uidChanged) refreshUserInfo()
})

// 登录后刷新用户信息（isFollow 字段依赖登录态）
watch(() => authStore.isLoggedIn, (val) => {
  if (val) refreshUserInfo()
})

// --- 个人主页菜单 ---
// 失败返回 null 而非 []、不加 default：Nuxt 把非 null（含空数组）当有效缓存，
// 会在水合期间拦截客户端重取；null 才能让 onBeforeMount 自动重新请求
const { data: menuData, refresh: refreshMenu } = await useAsyncData(
  'user-home-menu',
  async () => {
    try {
      const { rows } = await navigationApi.getList(2, 0)
      return rows || null
    } catch (e) {
      return null
    }
  }
)

// 客户端兜底：SSR 失败导致菜单为空时，重新获取
onMounted(async () => {
  if (!menuData.value || menuData.value.length === 0) {
    await refreshMenu()
  }
})
const menuList = computed(() => {
  const list = menuData.value || []
  return list.filter((m: any) => {
    const j = m.jurisdiction || 0
    // 0: 公开，所有人可见
    if (j === 0) return true
    // 1: 仅自己可见
    if (j === 1) return isOwner.value
    // 2: 登录用户可见
    if (j === 2) return authStore.isLoggedIn
    // 3: VIP 可见（暂按登录用户处理）
    if (j === 3) return authStore.isLoggedIn
    return true
  })
})

const isMenuActive = (menuRoute: string) => {
  return currentPath.value.startsWith(menuRoute)
}

// 根据当前路由匹配菜单名称，设置页面标题：个人主页-菜单名称-栖息地
const pageTitle = computed(() => {
  const path = currentPath.value
  let menuName = ''
  if (menuData.value) {
    const menu = (menuData.value as any[]).find((m: any) => path.startsWith(m.route))
    if (menu) menuName = menu.navigationName
  }
  if (path.includes('/lately')) menuName = '最近'
  return menuName ? `个人主页-${menuName}` : '个人主页'
})

// 规范链接、描述、分享卡片走 useSeo 兜底，标题沿用 pageTitle
useSeo({ title: () => pageTitle.value })

// 关注
const followApi = useFollowApi()
const followLoading = ref(false)
const handleFollow = async () => {
  if (!authStore.isLoggedIn) {
    const authDialogStore = useAuthDialogStore()
    authDialogStore.showLoginDialog(route.fullPath)
    return
  }
  if (!userInfo.value) return
  followLoading.value = true
  try {
    if (userInfo.value.isFollow) {
      await followApi.cancelFollow(uid.value, 1)
      userInfo.value.isFollow = false
    } else {
      await followApi.addFollow(uid.value, 1)
      userInfo.value.isFollow = true
    }
  } catch {
    // useApi 统一处理错误
  } finally {
    followLoading.value = false
  }
}

// 私信
const privateApi = usePrivateMessageApi()
const pmLoading = ref(false)
const handlePrivateMsg = async () => {
  if (!authStore.isLoggedIn) {
    const authDialogStore = useAuthDialogStore()
    authDialogStore.showLoginDialog(route.fullPath)
    return
  }
  pmLoading.value = true
  try {
    await privateApi.addUser(uid.value)
    navigateTo({ path: '/news', query: { type: 4, uid: uid.value } })
  } catch {
    // useApi 统一处理错误
  } finally {
    pmLoading.value = false
  }
}
</script>

<style scoped>
.user-home-page {
  height: 100vh;
  overflow: hidden;
  background: var(--color-surface-warm);
}

.user-home-container {
  max-width: 1200px;
  margin: 0 auto;
  width: 100%;
  height: 100%;
  padding: 16px 24px;
}

.user-home-layout {
  display: flex;
  gap: 20px;
  height: 100%;
}

/* 左列整列一张纸：头部与内容连续展开，不铺纸片、不画外框、不出投影——
   白页上的外框只是一圈盒子线；层次靠 hairline（头部 / 菜单 / 列表）与右侧分栏竖线 */
.user-home-left {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

/* 右侧统计列：以一条竖 hairline 与内容分栏（纸上的排版线）；内容宽 260 = 总宽 281 - 分栏内边距 20 - 线 1 */
.user-home-right {
  width: 281px;
  flex-shrink: 0;
  padding-left: 20px;
  border-left: 1px solid var(--color-border-light);
}

/* ======== 用户头部 + 菜单（融入纸面） ======== */
.user-header-card {
  flex-shrink: 0;
}

.user-header-body {
  display: flex;
  gap: 14px;
  padding: 32px 20px 22px;
  position: relative;
}

.back-home-link {
  position: absolute;
  top: 10px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  text-decoration: none;
  transition: color var(--transition-fast);
}

.back-home-link:hover {
  color: var(--color-primary);
}

.user-avatar-wrap {
  position: relative;
  flex-shrink: 0;
  width: 52px;
  height: 52px;
}

.user-home-avatar {
  width: 52px;
  height: 52px;
  border-radius: var(--radius-full);
  object-fit: cover;
  border: 2px solid var(--color-border-light);
  display: block;
}

.user-avatar-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-primary);
  color: #fff;
}

.owner-badge {
  position: absolute;
  bottom: 0;
  right: -4px;
  padding: 0 5px;
  font-size: 11px;
  line-height: 15px;
  color: #fff;
  background: var(--color-primary);
  border-radius: var(--radius-full);
  /* 描边色跟随纸面背景，避免纸上露灰边 */
  border: 2px solid var(--color-paper);
  font-weight: 500;
}

.user-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.user-nickname {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-lg);
  font-weight: 700;
  color: var(--color-ink);
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-introduce {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  margin: 0;
  line-height: var(--leading-relaxed);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-meta {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 2px;
}

.meta-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  padding: 1px 8px;
  border-radius: var(--radius-full);
  color: var(--color-primary);
  background: var(--color-primary-light);
}

/* 语义分色（低饱和墨调，底色由墨色派生，双主题自动跟随） */
.meta-tag.tag-amber {
  color: var(--tag-amber);
  background: color-mix(in srgb, var(--tag-amber) 13%, transparent);
}

.meta-tag.tag-green {
  color: var(--tag-green);
  background: color-mix(in srgb, var(--tag-green) 13%, transparent);
}

.meta-tag.tag-teal {
  color: var(--tag-teal);
  background: color-mix(in srgb, var(--tag-teal) 13%, transparent);
}

.meta-tag.tag-gray {
  color: var(--color-ink-muted);
  background: var(--color-sunken);
}

/* 主页链接胶囊：可点击外链，超长域名截断 */
.meta-link {
  text-decoration: none;
  max-width: 180px;
  overflow: hidden;
  white-space: nowrap;
  cursor: pointer;
}

.meta-link:hover {
  filter: brightness(0.96);
}

.user-header-actions {
  display: flex;
  justify-content: flex-end;
  align-items: flex-end;
  flex-shrink: 0;
  gap: 6px;
}

/* ======== 菜单（卡片内部） ======== */
.user-menu {
  display: flex;
  border-top: 1px solid var(--color-border-light);
  overflow-x: auto;
  padding: 0 4px;
}

.menu-item {
  padding: 10px 18px;
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  text-decoration: none;
  white-space: nowrap;
  border-bottom: 2px solid transparent;
  transition: all var(--transition-fast);
}

.menu-item:hover {
  color: var(--color-primary);
}

.menu-item.active {
  color: var(--color-primary);
  font-weight: 600;
  border-bottom-color: var(--color-primary);
}

/* ======== 内容区域（flex 容器，子页面自行管理滚动） ======== */
.user-content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-right: 4px;
}

/* ======== 右侧统计（透明分区：不出卡片，标题下 hairline 收口） ======== */
.stats-card {
  position: sticky;
  top: 16px;
}

.stats-title {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-light);
  margin: 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--color-border-light);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  padding-top: 6px;
}

.profile-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 4px;
  border-radius: var(--radius-md);
  transition: background var(--transition-fast);
}

.profile-stat:hover {
  background: color-mix(in srgb, var(--color-ink) 4%, transparent);
}

.stat-value {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--color-ink);
  line-height: 1;
}

.stat-label {
  font-size: 12px;
  color: var(--color-ink-faint);
}

/* ======== 头部内嵌统计（移动端显示） ======== */
.user-stats-row {
  display: none;
}

.user-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.user-stat-val {
  font-size: var(--text-lg);
  font-weight: 700;
  color: var(--color-ink);
}

.user-stat-label {
  font-size: 12px;
  color: var(--color-ink-faint);
}

/* ======== 响应式 ======== */
@media (max-width: 768px) {
  .user-home-page {
    height: auto;
    min-height: 100vh;
    overflow: auto;
  }

  .user-home-container {
    padding: 12px;
    height: auto;
  }

  .user-home-layout {
    flex-direction: column;
    height: auto;
  }

  .user-home-left {
    height: auto;
    overflow: visible;
  }

  .user-home-right {
    display: none;
  }

  .user-stats-row {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 4px;
    padding: 12px 20px;
    border-top: 1px solid var(--color-border-light);
  }

  .user-stat-val {
    font-size: var(--text-base);
  }

  .user-content {
    overflow: visible;
    padding-right: 0;
  }
}
</style>
