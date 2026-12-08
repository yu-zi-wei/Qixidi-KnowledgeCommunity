import type { AdminArticleItem } from '~/types'

export const useAdminArticleApi = () => {
  const api = useApi()

  /**
   * 获取用户文章列表（仅返回当前登录用户的文章）
   * @param params.groupingId 分类；labelId 标签（逗号串精确命中）；type 类型（1 原创 2 转载 3 翻译）
   * @param params.params 创作时间范围 beginCreateTime/endCreateTime（yyyy-MM-dd，结束日含当天）
   */
  const getArticleList = (params: {
    pageNum?: number
    pageSize?: number
    articleTitle?: string
    auditState?: number
    groupingId?: number
    labelId?: string
    type?: number
    params?: { beginCreateTime?: string; endCreateTime?: string }
  }) => {
    return api.postPage<AdminArticleItem>('/user/article/list', params)
  }

  /**
   * 删除文章
   */
  const deleteArticle = (id: number) => {
    return api.delete(`/user/delete/article/${id}`)
  }

  return {
    getArticleList,
    deleteArticle
  }
}
