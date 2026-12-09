import { computed, toValue, type MaybeRefOrGetter } from 'vue'

/**
 * 页面 SEO 统一入口：一次调用补齐 规范链接（canonical）/ Open Graph / Twitter 卡片 / robots / JSON-LD。
 *
 * - app.vue 里不带参数调用一次，给所有页面兜底（canonical、站点名、默认分享图）
 * - 页面里按需再调一次，只写自己有的东西：标题、描述、分享图、文章元信息、结构化数据
 * - 同名标签 unhead 自动去重，后注册的生效，所以页面里设置的会覆盖兜底值
 */

/** 生成规范链接时保留的地址栏参数：其余参数（?utm_source= 之类）不参与，避免同一页面分裂出一堆重复地址 */
const SEO_QUERY_WHITELIST = ['id', 'groupId', 'groupingId', 'page', 'month', 'albumId', 'label', 'author']

/** 站点默认描述：没写描述的页面（含 RSS）都用它 */
export const SITE_DESCRIPTION = '栖息地 — 记录想法、分享灵感、沉淀时光的个人博客'

/** 不该被搜索引擎收录的路径：登录后才能用的、纯客户端渲染的功能页 */
export const NON_INDEXABLE_PATH_PREFIXES = [
  '/admin', '/write', '/news', '/user', '/settings', '/follow', '/search', '/login', '/register', '/transfer'
]

const isNonIndexablePath = (path: string) =>
  NON_INDEXABLE_PATH_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`))

export interface SeoArticleMeta {
  publishedTime?: string
  modifiedTime?: string
  author?: string
  tags?: string[]
}

export interface SeoOptions {
  /** 页面标题（不含站名后缀，全局 titleTemplate 会补「 - 栖息地」） */
  title?: MaybeRefOrGetter<string | undefined>
  /** 页面描述（会按 160 字截断） */
  description?: MaybeRefOrGetter<string | undefined>
  /** 规范链接的路径（以 / 开头）。不传用当前路径；地址栏参数取白名单里的 */
  path?: MaybeRefOrGetter<string>
  /** 分享卡片类型：内容详情页传 article */
  type?: MaybeRefOrGetter<'website' | 'article'>
  /** 分享卡片图（绝对地址）。不传用站点默认图 */
  image?: MaybeRefOrGetter<string | undefined>
  /** 文章类元信息（og:article:*） */
  article?: MaybeRefOrGetter<SeoArticleMeta | undefined>
  /** 不被搜索引擎收录（草稿、私密内容、错误页） */
  noindex?: MaybeRefOrGetter<boolean>
  /** 结构化数据（JSON-LD 对象，或对象数组） */
  jsonLd?: MaybeRefOrGetter<Record<string, unknown> | Record<string, unknown>[] | null | undefined>
}

const DESCRIPTION_MAX_LENGTH = 160

/** 站点对外地址（不带结尾斜杠）：规范链接、sitemap、RSS、分享卡片的绝对地址都从这里拼 */
export const getSiteUrl = () => String(useRuntimeConfig().public.siteUrl).replace(/\/+$/, '')

/** 相对地址转绝对地址；已经是 http(s) 的原样返回 */
export const toAbsoluteUrl = (url: string | undefined, siteUrl: string = getSiteUrl()) => {
  if (!url) return undefined
  return /^https?:\/\//i.test(url) ? url : `${siteUrl}${url.startsWith('/') ? '' : '/'}${url}`
}

/** 把路径 + 白名单参数拼成站内规范路径（去掉结尾斜杠） */
export const normalizeSitePath = (path: string, query: Record<string, unknown>) => {
  let pathname = path.split(/[?#]/)[0] || '/'
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, '')
  const params = new URLSearchParams()
  for (const key of SEO_QUERY_WHITELIST) {
    const value = query[key]
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const search = params.toString()
  return search ? `${pathname}?${search}` : pathname
}

/** JSON-LD 写进 <script>：把 < 转义，正文里出现 </script> 也截不断标签 */
export const serializeJsonLd = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')

/**
 * 详情不存在时给搜索引擎看的真实状态码。
 * 后端的业务码在响应体里、HTTP 恒为 200，需要按情况区分：
 * - 没报错但没数据 / 后端回「资源不存在」→ 404（搜索引擎不会把「加载失败」页当成有效页面收录）
 * - 后端连不上、限流、网关错误 → 503（告诉搜索引擎稍后重试，不影响收录）
 */
export const resolveDetailStatus = (error: unknown): number => {
  if (!error) return 404
  const { statusCode, data } = (error ?? {}) as { statusCode?: number; data?: { code?: number } | null }
  const code = data?.code ?? statusCode
  if (code === undefined) return 503
  return [429, 502, 503, 504].includes(code) ? 503 : 404
}

/**
 * 页面 SEO 统一入口（规范链接 / 描述 / 分享卡片 / robots / JSON-LD）。
 *
 * 入参里的取值函数 / computed 会在调用的当下就被求值：客户端上 unhead 的 useHead 立即解析入参，服务端只压入、渲染时才求值。
 * 所以入参里只能引用调用之前已经初始化的变量，不能引用 useSeo 的返回值（const { siteUrl } = useSeo({ jsonLd: () => siteUrl })）——
 * 服务端一切正常，浏览器里是 ReferenceError
 */
export const useSeo = (options: SeoOptions = {}) => {
  const route = useRoute()
  const siteUrl = getSiteUrl()
  const siteName = String(useRuntimeConfig().public.siteName || '栖息地')
  const defaultImage = `${siteUrl}/img/logo.png`

  const sitePath = computed(() => normalizeSitePath(toValue(options.path) ?? route.path, route.query))
  const canonical = computed(() => `${siteUrl}${sitePath.value}`)

  // 描述：页面没写时用站点默认描述，分享卡片和搜索摘要不至于空白
  const description = computed(() =>
    (options.description ? toValue(options.description) : SITE_DESCRIPTION)?.trim().slice(0, DESCRIPTION_MAX_LENGTH) || undefined
  )
  const image = computed(
    () => toAbsoluteUrl(options.image ? toValue(options.image) : undefined, siteUrl) || defaultImage
  )

  // 直接用 useHead 拼 meta，不用 useSeoMeta：这个版本的 useSeoMeta 入参只能是普通对象（内部直接解构），
  // 传函数 / computed 时一条标签都不会渲染，而且没有报错
  useHead(() => {
    const jsonLd = options.jsonLd ? toValue(options.jsonLd) : null
    const desc = description.value
    const img = image.value
    const article = options.article ? toValue(options.article) : undefined
    const tags = article?.tags ?? []
    return {
      title: options.title ? toValue(options.title) : undefined,
      link: [{ rel: 'canonical', href: canonical.value }],
      meta: [
        {
          name: 'robots',
          // 没显式传 noindex 时，按路径判断（后台、写作、登录后的页面不收录）
          // max-image-preview:large：搜索结果里允许配大图（Google Discover 等）
          content: options.noindex
            ? (toValue(options.noindex) ? 'noindex, nofollow' : 'index, follow, max-image-preview:large')
            : (isNonIndexablePath(route.path) ? 'noindex, nofollow' : 'index, follow, max-image-preview:large')
        },
        desc ? { name: 'description', content: desc } : null,
        { property: 'og:site_name', content: siteName },
        { property: 'og:locale', content: 'zh_CN' },
        { property: 'og:url', content: canonical.value },
        { property: 'og:type', content: (options.type ? toValue(options.type) : undefined) ?? 'website' },
        options.title ? { property: 'og:title', content: toValue(options.title) } : null,
        desc ? { property: 'og:description', content: desc } : null,
        { property: 'og:image', content: img },
        { name: 'twitter:card', content: 'summary' },
        { name: 'twitter:image', content: img },
        article?.publishedTime ? { property: 'article:published_time', content: article.publishedTime } : null,
        article?.modifiedTime ? { property: 'article:modified_time', content: article.modifiedTime } : null,
        article?.author ? { property: 'article:author', content: article.author } : null,
        // 同一个 property 出现多条时要给不同的 key，否则会被去重成一条
        ...tags.map((tag, index) => ({ property: 'article:tag', content: tag, key: `article-tag-${index}` }))
      ].filter((meta): meta is Record<string, string> => !!meta),
      script: jsonLd
        ? [{ key: 'seo-jsonld', type: 'application/ld+json', innerHTML: serializeJsonLd(jsonLd) }]
        : []
    }
  })

  return { siteUrl, siteName, canonical, sitePath }
}
