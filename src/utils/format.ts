import dayjs from 'dayjs'

/**
 * 格式化日期
 */
export const formatDate = (date: string | Date, format = 'YYYY-MM-DD') => {
  return dayjs(date).format(format)
}

/**
 * 格式化日期时间
 */
export const formatDateTime = (date: string | Date) => {
  return dayjs(date).format('YYYY-MM-DD HH:mm:ss')
}

/**
 * 格式化金额
 */
export const formatMoney = (amount: number, precision = 2) => {
  return amount.toFixed(precision)
}

/**
 * 格式化百分比
 */
export const formatPercent = (value: number, precision = 1) => {
  return (value * 100).toFixed(precision) + '%'
}

/**
 * 格式化数字
 */
export const formatNumber = (num: number) => {
  return num.toLocaleString()
}

/**
 * 带符号金额，例如 +¥1,280 / -¥200 / ¥0
 */
export const formatSignedMoney = (amount: number) => {
  const sign = amount > 0 ? '+' : amount < 0 ? '-' : ''
  return `${sign}¥${Math.abs(amount).toLocaleString()}`
}

/**
 * 计算盈亏
 * actualWinning 为净赢利（投注额 ×（赔率 - 1）），中奖直接计入盈利
 */
export const calculateProfit = (betAmount: number, actualWinning: number, result: string) => {
  if (result === '中奖') {
    return actualWinning
  } else if (result === '未中奖') {
    return -betAmount
  }
  return 0 // 待开奖
}

/**
 * 计算胜率
 */
export const calculateWinRate = (winCount: number, totalCount: number) => {
  if (totalCount === 0) return 0
  return (winCount / totalCount) * 100
}

/**
 * 计算投资回报率
 */
export const calculateROI = (profit: number, investment: number) => {
  if (investment === 0) return 0
  return (profit / investment) * 100
}

export interface ValueEstimate {
  /** 盈亏平衡胜率（%） */
  breakEvenWinRate: number
  /** 每投 1 元的期望净收益（EV） */
  evPerYuan: number
  /** 按当前投注金额计算的期望净收益 */
  evAmount: number
  /** 凯利仓位比例（0~1，负值表示无正期望） */
  kellyFraction: number
  /** 半凯利建议金额（元） */
  halfKellyAmount: number
}

/**
 * 凯利 / EV 计算：赔率含本金，净赔率 b = odds - 1
 * EV(每元) = p·b - (1-p) = p·odds - 1
 * 凯利比例 f* = (p·b - (1-p)) / b
 */
export const calcValueEstimate = (
  odds: number,
  estimatedWinRatePct: number,
  bankroll: number,
  betAmount = 0
): ValueEstimate | null => {
  if (!Number.isFinite(odds) || odds <= 1) return null
  const p = Math.max(0, Math.min(1, estimatedWinRatePct / 100))
  const b = odds - 1
  const evPerYuan = p * odds - 1
  const kellyFraction = evPerYuan / b
  const safeFraction = Math.max(0, Math.min(1, kellyFraction))
  return {
    breakEvenWinRate: 100 / odds,
    evPerYuan,
    evAmount: evPerYuan * betAmount,
    kellyFraction,
    halfKellyAmount: safeFraction * 0.5 * Math.max(0, bankroll)
  }
}