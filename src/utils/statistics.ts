import dayjs, { type Dayjs } from 'dayjs'
import api from '@/utils/api'
import type {
  ApiResponse,
  DailyStatItem,
  GroupStatItem,
  OverviewStatistics
} from '@/types'

/** 统计周期：与页面下拉选项保持一致 */
export type StatisticsPeriod = '7days' | '30days' | '3months' | '6months' | '1year' | 'all'

/** 空概览数据，避免页面初始化时出现 undefined */
export const createEmptyOverview = (): OverviewStatistics => ({
  totalBets: 0,
  totalAmount: 0,
  totalWinning: 0,
  netProfit: 0,
  winRate: 0,
  avgBetAmount: 0,
  winCount: 0,
  loseCount: 0,
  pendingCount: 0
})

/**
 * 将周期选项换算为后端接受的日期范围。
 * all 表示全部时间，不传日期参数。
 */
export const resolvePeriodRange = (period: StatisticsPeriod): { startDate?: string; endDate?: string } => {
  if (period === 'all') {
    return {}
  }

  const today = dayjs()
  const startMap: Record<Exclude<StatisticsPeriod, 'all'>, Dayjs> = {
    '7days': today.subtract(6, 'day'),
    '30days': today.subtract(29, 'day'),
    '3months': today.subtract(3, 'month').add(1, 'day'),
    '6months': today.subtract(6, 'month').add(1, 'day'),
    '1year': today.subtract(1, 'year').add(1, 'day')
  }

  return {
    startDate: startMap[period].format('YYYY-MM-DD'),
    endDate: today.format('YYYY-MM-DD')
  }
}

/** 获取概览统计（总投注次数/金额、中奖金额、净收益、胜率等） */
export const fetchOverviewStats = async (period: StatisticsPeriod = 'all'): Promise<OverviewStatistics> => {
  const res = await api.get('/betting/statistics', {
    params: resolvePeriodRange(period)
  }) as ApiResponse<Partial<OverviewStatistics>>

  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取统计数据失败')
  }

  const data = res.data
  return {
    totalBets: Number(data.totalBets || 0),
    totalAmount: Number(data.totalAmount || 0),
    totalWinning: Number(data.totalWinning || 0),
    netProfit: Number(data.netProfit || 0),
    winRate: Number(data.winRate || 0),
    avgBetAmount: Number(data.avgBetAmount || 0),
    winCount: Number(data.winCount || 0),
    loseCount: Number(data.loseCount || 0),
    pendingCount: Number(data.pendingCount || 0)
  }
}

interface RawDailyStat {
  date?: string
  betCount?: number | string
  winCount?: number | string
  totalBetAmount?: number | string
  totalWinAmount?: number | string
  netProfit?: number | string
}

/** 获取按日统计，指定周期会补齐区间内没有投注的日期（值为 0） */
export const fetchDailyTrend = async (period: StatisticsPeriod = 'all'): Promise<DailyStatItem[]> => {
  const range = resolvePeriodRange(period)
  const res = await api.get('/betting/statistics/daily', { params: range }) as ApiResponse<RawDailyStat[]>

  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取趋势数据失败')
  }

  const statMap = new Map<string, DailyStatItem>()
  res.data.forEach(raw => {
    const date = String(raw.date || '').substring(0, 10)
    if (!date) return
    statMap.set(date, {
      date,
      betCount: Number(raw.betCount || 0),
      winCount: Number(raw.winCount || 0),
      betAmount: Number(raw.totalBetAmount || 0),
      winAmount: Number(raw.totalWinAmount || 0),
      netProfit: Number(raw.netProfit || 0)
    })
  })

  // 全部时间：只返回有记录的日期，按日期升序
  if (period === 'all') {
    return Array.from(statMap.values()).sort((a, b) => a.date.localeCompare(b.date))
  }

  // 指定周期：补齐区间内每一天
  const start = dayjs(range.startDate)
  const end = dayjs(range.endDate)
  const result: DailyStatItem[] = []
  for (let cursor = start; !cursor.isAfter(end, 'day'); cursor = cursor.add(1, 'day')) {
    const key = cursor.format('YYYY-MM-DD')
    result.push(statMap.get(key) || {
      date: key,
      betCount: 0,
      winCount: 0,
      betAmount: 0,
      winAmount: 0,
      netProfit: 0
    })
  }
  return result
}

interface RawGroupStat {
  league?: string
  betType?: string
  betCount?: number | string
  totalBetAmount?: number | string
  totalWinAmount?: number | string
  netProfit?: number | string
  winCount?: number | string
  loseCount?: number | string
  winRate?: number | string
  avgOdds?: number | string
}

const fetchGroupStats = async (
  url: string,
  period: StatisticsPeriod,
  nameField: 'league' | 'betType'
): Promise<GroupStatItem[]> => {
  const res = await api.get(url, {
    params: resolvePeriodRange(period)
  }) as ApiResponse<RawGroupStat[]>

  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取分组统计数据失败')
  }

  return res.data.map(raw => {
    const totalAmount = Number(raw.totalBetAmount || 0)
    const netProfit = Number(raw.netProfit || 0)
    return {
      name: raw[nameField] || '未知',
      betCount: Number(raw.betCount || 0),
      totalAmount,
      totalWinning: Number(raw.totalWinAmount || 0),
      netProfit,
      winCount: Number(raw.winCount || 0),
      loseCount: Number(raw.loseCount || 0),
      winRate: Number(raw.winRate || 0),
      avgOdds: Number(raw.avgOdds || 0),
      roi: totalAmount > 0 ? netProfit / totalAmount : 0
    }
  })
}

/** 按联赛统计 */
export const fetchLeagueStats = (period: StatisticsPeriod = 'all') =>
  fetchGroupStats('/betting/statistics/league', period, 'league')

/** 按投注类型统计 */
export const fetchBetTypeStats = (period: StatisticsPeriod = 'all') =>
  fetchGroupStats('/betting/statistics/bettype', period, 'betType')
