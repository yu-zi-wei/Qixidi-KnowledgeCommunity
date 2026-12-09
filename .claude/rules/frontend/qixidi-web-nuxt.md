# qixidi-web-nuxt 开发规范

栖息地博客前端开发规范。

---

## 🔴🔴🔴 最高优先级规则

**当用户提供接口时，必须先去 `qixidi-service` 查看接口定义！绝对不能瞎编字段名！**

流程：接口路径 → Grep 后端 Controller → 查 VO/BO 字段定义 → 确认参数与返回格式 → 再写前端代码。

---

## API 调用规范

- 后端项目位置：`D:\Project\qixidi\qixidi-service`（`grep -rn "接口路径" --include="*.java"`）
- 响应格式：非分页 `{ code, msg, data }` 用 `api.post/put/delete`（自动解包）；分页 `{ total, rows }` 用 `api.postPage`（POST body 携带 BO + 分页字段）
- **查询对象接口一律 POST**（2026-10-30 后端定版）：`api.get` 仅用于单简单参数/路径参数接口；新查询接口勿用 `api.getPage`
- 参数接收：`@RequestBody`→JSON body（查询+分页全在 body）/ `@RequestPart`→FormData / `@PathVariable`→路径
- API 模块放 `composables/`，命名 `useXxxApi.ts`（自动导入）

### API 错误处理（强制）

**`useApi` 已统一拦截错误并弹出后端 `msg`，页面禁止重复写 `message.error`。**

```typescript
// ✅ 只在需要流程控制时 try/catch（关 loading 等）；catch 空逻辑可整个省略
try {
  await api.saveData(data)
  message.success('保存成功')  // 成功提示可以写
} catch {} finally { saving.value = false }

// ❌ 禁止：catch 里再弹错误（重复）、硬编码错误消息（后端 msg 更准）
```

例外（需自己处理）：剪贴板 `navigator.clipboard`、文件上传 `useOssApi`（XHR 不走 useApi）、前端表单校验 `message.warning`。

---

## SSR 规范

- `useMessage()`/`useDialog()` 等需要 provider 的 composable **不能在 SSR 阶段的 setup 顶层调用**——放事件处理函数内或用 `.client.vue`
- 影响布局的关键样式放全局 `main.css`（scoped CSS 有闪烁风险）

### useAsyncData 兜底模式（强制）

SSR 可能失败的 useAsyncData，**handler 失败必须返回 `null`，且禁止配 `default` 选项**：

```typescript
const { data } = await useAsyncData('key', async () => {
  try {
    const { rows } = await api.getList()
    return rows || null
  } catch (e) { return null }
})
const list = computed(() => data.value || [])  // 消费端兜底
```

机制：返回 `[]`（非 null）或配了 `default` 会让水合期把缓存当有效数据短路，客户端**永远不会重新请求**（静默失败）。返回 `null` + 无 default → 水合时自动重取。dev 模式返回 null 会打 may be duplicated 警告，是预期提示，勿"修复"。

- key 必须随路由参数变化（computed key），禁止固定 key + 手动 watch 补救
- 顺序 await 每个 useAsyncData，**禁止 `await Promise.all([...useAsyncData])`**（组合 await 破坏 onMounted 注册时序，兜底静默失效）
- **Nuxt 4 起 `data` 是 shallowRef**：改它里面的字段不触发更新——本页直接改（`data.value.isFollow = true`）和子组件通过 props 改（`props.essay.isFabulous = true`）都算；数据会流到「要改字段」的地方的调用必须加 `{ deep: true }`
- 详细用法见 [nuxt-data-fetching.md](nuxt-data-fetching.md)

### HTML 嵌套禁忌

浏览器会自动"修复"非法嵌套导致 SSR 与客户端 DOM 不一致：

| 外层 | 内层禁止 | 替代 |
|------|---------|------|
| `<a>`/NuxtLink | `<a>`、`<button>` | 内层用 `<span @click.stop>` |
| `<button>` | `<a>`、`<button>` | 外层改 `<div>`，或拆并列 |

### SSR 首屏与缓存（2026-12-09 定版）

- **列表页首屏必须在 SSR 阶段取**：用 `useLazyAsyncData`（不阻塞客户端导航）；`getCachedData` 只在水合时回 payload、客户端导航时回 `undefined`（进页面拿最新数据）。数据落到组件本地状态 / store 的 `watch` 必须 `flush: 'sync'`，否则服务端渲染发生在回调之前，HTML 里是空列表
- **由布局渲染、数据却来自页面的组件（右侧侧边栏）必须调 `useSsrAsyncDataReady()`**：服务端渲染不等异步的兄弟组件，布局渲染侧边栏时 `await useAsyncData` 的页面还没恢复执行；不调的话 SSR 出来是空节点 / 骨架屏，浏览器里报 Hydration node mismatch
- **Markdown 渲染只在服务端**：一律 `useMarkdown().renderMarkdown()`（SSR 直接渲染，客户端请求 `/render/markdown`，接口不可用回退本地）。禁止在客户端代码里静态 import `utils/markdown.ts`——会把约 540KB 的渲染链打进浏览器包
- **API 封装禁止 `$fetch` + `public.apiBase`**：那是浏览器侧的 `/api` 相对地址，SSR 时打不到后端（页面静默取不到数据）；统一走 `useApi()`（内部按 SSR / 浏览器区分地址）
- **公共参考数据走 Nitro `/data/*`**（导航、标签分组、站点信息、热门榜；生产环境 swr 缓存 5 分钟）：用 `useRequestFetch()('/data/xxx')` 取，不要直接打后端
- **匿名访客的公共页面有 SSR 页面缓存**（`server/utils/page-cache.ts`，仅生产环境，登录请求不读不写）：新增要缓存的页面在其 `RULES` 登记；缓存键只认白名单里的地址栏参数；排查看响应头 `x-page-cache`（`fresh` 新鲜缓存 / `stale` 过期先回旧页并后台刷新），线上应急关闭用 `NUXT_SSR_PAGE_CACHE=false`。开关走 `runtimeConfig.ssrPageCache`，**禁止用 `import.meta.prod` 判断生产环境**（Nitro 运行时里它是 undefined）。服务端要拿渲染页的最终响应体，**`render:response` 和 `beforeResponse` 两个钩子必须都挂**（见 `server/plugins/page-cache.ts`）：Nuxt 3.21 的渲染页只经过后者、Nuxt 4.7 只触发前者，单挂一个换版本后静默失效
- **Nitro 路由引用项目文件一律相对路径**：`server/routes/x.ts` 到 `server/utils`、项目根分别差 1 层、2 层。层级写错 Nitro 构建失败，dev 表现为一直停在「Restarting Nuxt...」
- **页面 SEO 一律 `useSeo()`**（`composables/useSeo.ts`：规范链接 / 描述 / 分享卡片 / robots / JSON-LD，app.vue 已全局兜底）；禁止 `useSeoMeta()`——本版本 unhead 的入参只能是普通对象，传函数 / computed 时一条标签都不渲染且无报错。**`useSeo` 入参里的取值函数在调用当场就被求值**（客户端 unhead 立即解析入参，服务端渲染时才求值）：不能在里面引用 `useSeo` 的返回值或调用之后才声明的变量——SSR 一切正常，浏览器里 ReferenceError。详情页内容不存在时服务端抛真实状态码：`throw createError({ statusCode: resolveDetailStatus(error) })`

---

## 组件规范

### 组件自动导入前缀

`components/` 子目录的组件名带目录前缀：`common/MdEditorWithVideo.vue` → `<CommonMdEditorWithVideo>`（写错会**静默渲染失败**，先 grep 使用先例确认）。

### middleware 注册名（强制）

**middleware 文件名 camelCase 会被注册为 kebab-case**：`mcpCreator.ts` → 注册名 `mcp-creator`，`definePageMeta` 引用必须写 `'mcp-creator'`——写 camelCase 点菜单直接崩（Unknown route middleware）。

### 图标（强制）

统一 Tabler Icons（`@vicons/tabler`），禁止 @nuxt/icon 或 Emoji。**图标名以官方名为准，不能凭记忆写**——不存在的导出会运行时整页崩。拿不准先查：`ls node_modules/@vicons/tabler/es/ | grep -i 关键词`。

### 页面跳转（强制）

**用户可能中键点击（新标签页）的跳转必须用 `<NuxtLink>`**（文章卡片、列表项、标签、通知图标等）；操作型跳转（返回、登录重定向、提交后跳转）用 `navigateTo`。NuxtLink 记得 `text-decoration: none`。

### 时间显示（强制）

统一用 `~/utils/formatTime.ts`：`formatTime`（相对时间）+ `getFullDateTime`（title 属性），禁止组件内自定义时间格式化函数。相对时间必须带 `:title`。

### 文章列表统计（强制）

浏览/点赞/评论数无论是否为 0 都必须展示（`{{ item.x || 0 }}`），保持图标布局一致。

### Scoped CSS 类名唯一（强制）

Nuxt SSR 下 scoped CSS 注入顺序不稳定，**不同组件共用同一类名会随机互相覆盖**。每个组件用带前缀的唯一类名（`article-stat` / `sidebar-stat` / `popover-stat`），禁止通用类名（`stat-item`、`card-item`、`meta-info`）。例外：`main.css` 全局类、Tailwind 工具类。

### Naive UI 组件行为差异

- **n-modal/n-drawer teleport 到 body，scoped CSS 选不中节点静默失效**（实证：admin/mcp 弹窗 width 类从未生效撑满全屏）——宽度等尺寸样式只能 inline `:style` 或全局样式，禁止给 teleport 类组件写 scoped 尺寸类

- **n-tabs 的 `.n-tabs-pane-wrapper` 只在 animated + top/bottom placement 时渲染**（源码实证），非 animated 时 pane 直挂 n-tabs 根下——`:deep(.n-tabs-pane-wrapper)` 会静默落空。tabs 内滚动布局直接约束 `:deep(.n-tab-pane)`（根元素显式 `display:flex; flex-direction:column` + pane `flex:1; min-height:0; overflow-y:auto`），不依赖 wrapper；且 animated 的 wrapper 有 inline height/maxHeight 切换动画，flex 限高容器内切 tab 会高度抽动，限高场景去 animated

- **n-menu/n-tree 的 key 必须唯一**：折叠/展开按 key 增删，key 重复会联动。分组节点的 key 一律用唯一 id（`menu-${item.id}`），叶子节点可用 route（供 `:value` 高亮匹配）；`route || fallback` 兜不住非空占位串（如 `"-"`），见 `layouts/admin.vue` 的 `getMenuKey`
- **n-tabs 占满整行**：放进 flex 行内会独自占一行挤走其他元素，需 `width: auto; flex-shrink: 0`
- **Naive 主题变量（`--n-*`）挂在组件根节点的 inline style 上**：类选择器与 `:style` 追加同名变量都压不过（实证 n-menu 选中色仍是默认值），覆盖必须在组件根的类规则里写 `!important`（见 `layouts/admin.vue` 的 `.admin-menu`）
- **Transfer 穿梭框**：面板标题用 `source-title`/`target-title`（不是 render 函数）；不支持 `#source`/`#target` slot；高度用固定像素，禁百分比/flex。开发顺序：先最简实现跑通 → 再加样式，一次只改一个问题
- **grid 双栏等宽**：并排卡片列写 `grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)`，不能只写 `1fr 1fr`（子项 min-width:auto，nowrap 长文本会撑开挤压相邻列，内部 ellipsis 失效）
- **flex 子项含不可收缩内容（nowrap 胶囊/chip 横滚条）必须 `min-width: 0` 断链**：否则固有宽度沿 flex 链层层外传，移动端撑出整页横向滚动（实测：12 个月份胶囊 678px 把 375px 页面撑到 771px）；外层容器可再叠 `overflow-x: clip` 兜底

### 瀑布流布局（强制）

禁止用 CSS `columns` 做瀑布流——列优先填充导致视觉顺序乱，且追加数据触发全列重新平衡、旧图跳位。一律 JS 贪心分列（逐项放最矮列），估算高度必须确定性（固定值），才能保证触底追加时已渲染项永不换列。分列后 **DOM 顺序是列优先序 ≠ 时间序**——滚动高亮等按 DOM 序取"最后一个"的逻辑必错，须按数据时间序判定（如取过线标记中时间最早的）。参考 `ReadingEssaysWaterfall`、`pages/album/index.vue`。

### md-editor-v3 编程式插入（强制）

禁止 `content.value += text`（永远追加末尾）。编辑器从未聚焦时 selectionStart=0 会插到**开头**——用 `@onFocus` 标记"放置过光标"，统一入口 `components/common/MdEditorWithVideo.vue` 的 `insertToEditor`。

---

## 样式与主题（强制）

- 所有新增样式支持浅色/深色双主题：颜色一律 CSS 变量（`--color-ink` 等），禁止硬编码色值；Tailwind 用 `dark:` variant
- 设计 token（字体/间距/圆角/阴影/动画）见 [design-system.md](design-system.md)，禁止硬编码字号间距
- 优先复用 `main.css` 全局样式（`.article-card`、`.tab-bar` 等），组件内只写特殊样式
- **scoped 样式里禁止 `:global(...)` 后面再跟选择器**：Vue 把它当成整个选择器，后半段被丢弃，声明落到 `<html>` 上全页生效（`:root.dark .x { filter }` 会变成整页被压暗）。主题根（`:root.dark` / `.dark`）作为祖先原样写即可，Vue 只给最后一段加 `data-v`
- **非 scoped 的 `<style>` 块全站只允许两类**：`body.page-xxx .home-main` 的移动端间距补丁（必须在 `@media` 内）、第三方组件皮肤；其余一律 scoped。把全局样式收成 scoped 时只做 `:deep()` 包裹，不摘出、不重排规则——规则必须连同所在的 `@media` 一起保留，丢了 `@media` 窄屏样式会在桌面端生效
- 外链 webfont 的 `display` 一律 `swap`、禁 `optional`：optional 首屏窗口内未加载完会永久回退系统字体且会话内不切换，dev 频繁刷新/生产首访会出现「本地粗、生产细」的字体不一致假象

---

## 布局规范

### admin 布局滚动模型（强制）

`layouts/admin.vue` 整页永不滚动，滚动责任在 `.admin-content`（overflow-y:auto）。新页面两种写法皆可：

| 模式 | 写法 | 滚动位置 |
|------|------|---------|
| 自管滚动 | 根节点 `height:100%` + 列表区 `flex:1;min-height:0;overflow-y:auto` | 页面内部列表区 |
| 文档流 | 无高度约束 | `.admin-content` 整体 |

自管滚动可把分页放滚动容器外常驻底部。**新增后台页面必测：长列表能滚到最底部（分页/末条可见）**。

### 移动端页面间距覆盖

布局默认移动端 `padding-top: 260px`，需要不同间距的页面：`useHead({ bodyAttrs: { class: 'page-xxx' } })` + 非 scoped 样式覆盖 `body.page-xxx .home-main { padding-top: ... !important }`。禁止 JS 直接操作父布局 DOM、禁止 scoped 覆盖（选不中父元素）。

已有间距：默认 260px（首页）| `page-reading-essays` 170px | `page-tool` 160px | `page-article-archive`/`page-friend-link`/`page-label`/`page-regarding` 70px

---

## Nuxt dev 与 build 互斥（强制）

**dev server 运行期间禁止执行 `nuxi build`**——共用 `.nuxt` 目录互相污染：dev 中跑 build 会产出混入 vite-node 代码的 `.output`（部署后整站 500）；build 后 dev 会 HMR 失效/新增组件不生效/`#app-manifest` 解析失败。测试实例用完必须立即关闭（详见 code-basics「测试实例管理」）。

同族坑：**先引用、后建组件文件** → Vite transform 缓存陈旧，组件静默渲染失败（点击无反应，仅控制台 resolve component 警告）。修复：`touch` 引用方强制重新 transform。预防：**先 Write 新组件文件，再 Edit 引用方**。

验证代码的正确姿势：开发期用 dev + 浏览器；需要 build 验证编译时**先停 dev** 再 build。

dev 不能停、又要验证生产构建时：把源码（不含 `node_modules` / `.nuxt` / `.output`）复制到临时目录，用目录联接（`mklink /J`）把副本的 `node_modules` 指向原目录，在副本里 `nuxt build`。清理时必须先 `rmdir` 联接本身，**禁止对含联接的目录 `rm -rf`**（会顺着联接删掉真正的 node_modules）。

---

## 无头浏览器 / 截图测试（按需触发）

**禁止默认执行无头浏览器或截图测试，除非用户明确要求**（如点名要对比图、截图或浏览器验证）。常规 UI/前端改动做静态检查后直接交付，验证由用户自行完成；用户明确要求时再按以下方式执行（脚本存 `%TEMP%\qixidi-pptr\` 可复用）：

1. **驱动**：`puppeteer-core` + 本机 Edge 无头（`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`）
2. **登录态构造**（admin 页必经）：
   - token 来源：Redis db1 `KEYS "Authorization:login:token-session:*"` 取 key 后缀（注意不是 `login:token:*`——那个的后缀是 loginId:device；本机 Redis 3.2.100 的 `--scan` 不返回结果，必须用 `KEYS`；**只读，token 值不得进日志**）；**key 多为失效残留（实测 23 个仅 4 个有效），须逐个带 `Bearer` 前缀 fetch `/oauth/getInfo` 探测**（响应 `{code, msg, data:{isLogin, user:{uuid, roleId}}}`），挑 `data.isLogin === true` 的用；进 `/admin/**` 还需 `roleId` 2/3（creator）
   - **注入方式必须是 `auth` cookie**：`document.cookie = 'auth=' + encodeURIComponent(JSON.stringify({token})) + '; path=/'`，注入后重载让 `auth-init.client.ts` 读到
   - 🔴 **不能往 localStorage 注入**：本项目 pinia persist 默认 storage 是 cookie（key=store id=`auth`）
3. **页面导航一律 URL goto**：`window.__vue_app__` 在当前 dev 已不暴露（2026-11-02 实证 hasVueApp:false），`$router.push` 客户端导航与 `$pinia` 内存态读取通道全部失效，别再按旧通道写脚本
4. **断言**：量测（getBoundingClientRect、scrollHeight、getComputedStyle）+ 截图双确认；`page.on('pageerror')` 收集运行时错误；计算色（color-mix 等）computed 返回 `color(srgb ...)` 与 hex 变量不可直接比，用 canvas `fillStyle` 赋值读回归一化
5. **登录态断言用 UI 信号**（pinia 内存态通道已失效）：creator 登录 = `a[href="/write/article"]` 存在 / 导航头像存在；禁止 `body.innerText.includes('用户名')`（同名文章假阳性）。admin 页 404 先怀疑登录态（creator 中间件 abort 表现即 404 页），别先查路由

---

## dev server 运维（Windows）

| 坑 | 规则 |
|----|------|
| PowerShell 后台管道任务会被宿主会话回收（exit 9、无日志） | 长驻 dev 用独立进程：`Start-Process cmd.exe /c "npx nuxi dev > %TEMP%\xxx.log 2>&1"` |
| dev 启动早于新页面文件创建 → 路由 watcher 失效，新页面 404 | 新建页面目录后 404，先比对 dev 启动时间 vs 文件创建时间，重启 dev |
| Nuxt dev 路由是 Vite 虚拟模块不落盘 | `__vue_app__` 路由表判据已失效（dev 不再暴露），404 排查用「重启 dev 后 URL goto 复测」 |
| 未登录直接 URL 访问 `/admin/**` 显示 404 错误页 | 属预期（路由守卫 abort），验证 admin 页须先构造登录态 |

---

## 站点刻意设计清单（勿当缺陷上报）

时光小记宽容器（1352px 无侧栏）而其他内容页 992px；用户主页无站点导航（独立 1200px 布局）；全站无传统 footer（页脚信息在首页侧边栏）；各页卡片圆角/阴影差异——均为刻意设计。UI 巡检先排除本清单；新发现的跨页差异先确认设计意图，判断标准是 bug 和功能障碍，不是风格差异。

---

**核心原则**：所有新代码必须支持双主题，禁止硬编码颜色，禁止瞎编接口字段名。
