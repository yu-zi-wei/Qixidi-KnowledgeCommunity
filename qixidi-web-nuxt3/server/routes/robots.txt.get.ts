import { defineEventHandler, setResponseHeader } from 'h3'

/**
 * GET /robots.txt —— 允许抓取全站，登录后才能用的页面、接口类路径不给抓
 */
export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  const siteUrl = String(useRuntimeConfig().public.siteUrl).replace(/\/+$/, '')

  const disallowed = [
    '/admin', '/write', '/news', '/user', '/settings', '/follow', '/search',
    '/login', '/register', '/transfer', '/api/', '/data/', '/render/', '/changelog-data'
  ]

  return [
    'User-agent: *',
    'Allow: /',
    ...disallowed.map(path => `Disallow: ${path}`),
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    ''
  ].join('\n')
})
