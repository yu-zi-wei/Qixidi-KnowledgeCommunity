/**
 * 折线平滑：单调三次插值把折线顶点转成 SVG 曲线路径
 *
 * 曲线经过每个数据点、拐角圆润；每一段内保持单调，不会冲出相邻两点的取值范围。
 * 计数类数据（大多贴着 0、偶有高峰）不能用普通贝塞尔 / Catmull-Rom 平滑——
 * 那类曲线会在两个高峰之间「荡」到 0 以下，画出实际不存在的负值波谷。
 * @param points - 顶点 [x, y]，按 x 升序
 * @returns SVG path 的 d（n ≥ 3 时为 M + 若干段三次贝塞尔 C）
 */
export const toSmoothPath = (points: [number, number][]): string => {
  const n = points.length
  if (n === 0) return ''
  if (n === 1) return `M${points[0][0]},${points[0][1]}`
  if (n === 2) return `M${points[0][0]},${points[0][1]} L${points[1][0]},${points[1][1]}`

  const xs = points.map(p => p[0])
  const ys = points.map(p => p[1])

  // 各段割线斜率
  const secant: number[] = []
  for (let i = 0; i < n - 1; i++) {
    const dx = xs[i + 1] - xs[i]
    secant.push(dx === 0 ? 0 : (ys[i + 1] - ys[i]) / dx)
  }

  // 各顶点切线斜率：两端取相邻段斜率，中间取两侧斜率的平均
  const tangent: number[] = new Array(n)
  tangent[0] = secant[0]
  tangent[n - 1] = secant[n - 2]
  for (let i = 1; i < n - 1; i++) tangent[i] = (secant[i - 1] + secant[i]) / 2

  // 逐段限制切线：必须落在 0 ~ 3 倍「段斜率」之间（方向与该段一致、不过陡）。
  // 这是单调三次插值的充分条件：每一段内曲线单调，绝不超出两端点的取值范围。
  // 不能只用 Fritsch–Carlson 的圆条件（α² + β² ≤ 9）——那只对整体单调的数据成立，
  // 「急降后缓升」的谷点会带着下降的惯性，曲线先往下再往上，冲出真实最小值
  for (let i = 0; i < n - 1; i++) {
    const lo = Math.min(0, 3 * secant[i])
    const hi = Math.max(0, 3 * secant[i])
    tangent[i] = Math.min(hi, Math.max(lo, tangent[i]))
    tangent[i + 1] = Math.min(hi, Math.max(lo, tangent[i + 1]))
  }

  const f = (v: number) => +v.toFixed(3)
  let d = `M${f(xs[0])},${f(ys[0])}`
  for (let i = 0; i < n - 1; i++) {
    // 三次贝塞尔：控制点落在顶点切线上、距顶点 1/3 段宽处
    const dx = (xs[i + 1] - xs[i]) / 3
    d += ` C${f(xs[i] + dx)},${f(ys[i] + tangent[i] * dx)} ${f(xs[i + 1] - dx)},${f(ys[i + 1] - tangent[i + 1] * dx)} ${f(xs[i + 1])},${f(ys[i + 1])}`
  }
  return d
}
