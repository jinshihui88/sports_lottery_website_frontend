/** 年度投注报告海报数据 */
export interface AnnualReportData {
  year: string
  totalBets: number
  totalAmount: number
  totalWinning: number
  netProfit: number
  winRate: number
  bestDayProfit: number
  worstDayProfit: number
  maxRedStreak: number
  maxBlackStreak: number
  favoriteLeague: string
  disciplineScore: number | null
  monthly: { month: number; netProfit: number }[]
  comment: string
}

const W = 750
const H = 1320
const FONT = '"Microsoft YaHei", "PingFang SC", "Helvetica Neue", sans-serif'
const RED = '#f56565'
const GREEN = '#48bb78'
const INK = '#303133'
const MUTED = '#909399'

const roundedRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

const card = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
  ctx.save()
  ctx.shadowColor = 'rgba(31, 45, 61, 0.08)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 4
  roundedRect(ctx, x, y, w, h, 16)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.restore()
}

const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] => {
  const lines: string[] = []
  let current = ''
  for (const ch of text) {
    if (ctx.measureText(current + ch).width > maxWidth && current) {
      lines.push(current)
      current = ch
    } else {
      current += ch
    }
  }
  if (current) lines.push(current)
  return lines
}

const signedMoney = (v: number) => `${v >= 0 ? '+' : ''}¥${Math.abs(v).toLocaleString()}`

/**
 * 使用 Canvas 自绘年度投注报告长图并返回 PNG dataURL（零外部依赖，离线可用）
 */
export const renderAnnualReportPoster = (data: AnnualReportData): string => {
  const canvas = document.createElement('canvas')
  const dpr = 2
  canvas.width = W * dpr
  canvas.height = H * dpr
  const ctx = canvas.getContext('2d')!
  ctx.scale(dpr, dpr)

  // 背景
  ctx.fillStyle = '#f0f2f5'
  ctx.fillRect(0, 0, W, H)

  // 头部渐变
  const grad = ctx.createLinearGradient(0, 0, W, 330)
  grad.addColorStop(0, '#2b3a67')
  grad.addColorStop(1, '#5b4b8a')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, 330)

  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.font = `600 20px ${FONT}`
  ctx.fillText('体彩投注记录管理系统', 44, 62)

  ctx.fillStyle = '#ffffff'
  ctx.font = `700 46px ${FONT}`
  ctx.fillText(`${data.year} 我的投注年报`, 44, 140)

  ctx.fillStyle = 'rgba(255,255,255,0.78)'
  ctx.font = `18px ${FONT}`
  ctx.fillText('每一笔记录，都是一次与自己的对话', 44, 186)

  // 年度净收益主卡
  card(ctx, 36, 236, 678, 156)
  ctx.fillStyle = MUTED
  ctx.font = `18px ${FONT}`
  ctx.fillText('年度净收益', 64, 280)
  ctx.fillStyle = data.netProfit > 0 ? RED : data.netProfit < 0 ? GREEN : INK
  ctx.font = `700 54px ${FONT}`
  ctx.fillText(signedMoney(data.netProfit), 64, 354)
  ctx.fillStyle = MUTED
  ctx.font = `16px ${FONT}`
  ctx.fillText(`ROI ${data.totalAmount > 0 ? ((data.netProfit / data.totalAmount) * 100).toFixed(1) : '0.0'}% · 共 ${data.totalBets} 笔`, 64, 381)

  // 6 项指标卡
  const metrics: { label: string; value: string; color?: string }[] = [
    { label: '总投注次数', value: `${data.totalBets} 笔` },
    { label: '总投入', value: `¥${data.totalAmount.toLocaleString()}` },
    { label: '总回报', value: `¥${data.totalWinning.toLocaleString()}` },
    { label: '胜率', value: `${data.winRate.toFixed(1)}%` },
    { label: '最长连红 / 连黑', value: `${data.maxRedStreak} 天 / ${data.maxBlackStreak} 天`, color: RED },
    { label: '最爱联赛', value: data.favoriteLeague || '--' }
  ]
  const cardW = 214
  const cardH = 112
  const gap = 18
  metrics.forEach((m, i) => {
    const col = i % 3
    const row = Math.floor(i / 3)
    const x = 36 + col * (cardW + gap)
    const y = 414 + row * (cardH + gap)
    card(ctx, x, y, cardW, cardH)
    ctx.fillStyle = MUTED
    ctx.font = `15px ${FONT}`
    ctx.fillText(m.label, x + 20, y + 38)
    ctx.fillStyle = m.color || INK
    ctx.font = `700 24px ${FONT}`
    const value = m.value.length > 10 ? m.value.slice(0, 10) : m.value
    ctx.fillText(value, x + 20, y + 82)
  })

  // 月度盈亏柱状图
  card(ctx, 36, 676, 678, 296)
  ctx.fillStyle = INK
  ctx.font = `700 22px ${FONT}`
  ctx.fillText('月度盈亏分布', 64, 718)
  ctx.fillStyle = MUTED
  ctx.font = `14px ${FONT}`
  ctx.fillText('红盈绿亏', 640, 717)

  const chartX = 64
  const chartW = 622
  const zeroY = 872
  const maxAbs = Math.max(100, ...data.monthly.map(m => Math.abs(m.netProfit)))
  const barW = 32
  const step = chartW / 12
  ctx.strokeStyle = '#e4e7ed'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(chartX, zeroY)
  ctx.lineTo(chartX + chartW, zeroY)
  ctx.stroke()

  data.monthly.forEach((m, i) => {
    const cx = chartX + step * i + step / 2
    const barH = Math.max(2, (Math.abs(m.netProfit) / maxAbs) * 100)
    ctx.fillStyle = m.netProfit > 0 ? RED : m.netProfit < 0 ? GREEN : '#dcdfe6'
    roundedRect(ctx, cx - barW / 2, m.netProfit >= 0 ? zeroY - barH : zeroY, barW, barH, 4)
    ctx.fill()
    ctx.fillStyle = MUTED
    ctx.font = `13px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillText(`${m.month}月`, cx, 950)
    ctx.textAlign = 'left'
  })

  // 纪律评分与年度评语
  card(ctx, 36, 994, 678, 244)
  ctx.fillStyle = INK
  ctx.font = `700 22px ${FONT}`
  ctx.fillText('纪律评分 · 年度评语', 64, 1036)

  if (data.disciplineScore !== null) {
    ctx.fillStyle = MUTED
    ctx.font = `15px ${FONT}`
    ctx.fillText(`纪律评分 ${data.disciplineScore} / 100`, 64, 1076)
    roundedRect(ctx, 64, 1089, 620, 10, 5)
    ctx.fillStyle = '#ebeef5'
    ctx.fill()
    roundedRect(ctx, 64, 1089, Math.max(10, (data.disciplineScore / 100) * 620), 10, 5)
    ctx.fillStyle = data.disciplineScore >= 70 ? RED : '#e6a23c'
    ctx.fill()
  }

  ctx.fillStyle = '#606266'
  ctx.font = `17px ${FONT}`
  const commentY = data.disciplineScore !== null ? 1132 : 1092
  wrapText(ctx, data.comment, 620).slice(0, 4).forEach((line, i) => {
    ctx.fillText(line, 64, commentY + i * 28)
  })

  // 底部落款
  ctx.fillStyle = '#a8abb2'
  ctx.font = `14px ${FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(`生成于 ${new Date().toLocaleDateString('zh-CN')} · 仅作个人复盘记录`, W / 2, 1282)
  ctx.textAlign = 'left'

  return canvas.toDataURL('image/png')
}
