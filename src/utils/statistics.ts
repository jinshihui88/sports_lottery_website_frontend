import dayjs, { type Dayjs } from 'dayjs'
import api from '@/utils/api'
import { toBetRecord } from '@/stores/records'
import type {
  ApiResponse,
  BetRecord,
  DailyStatItem,
  DisciplineStatistics,
  GroupStatItem,
  OverviewStatistics,
  RecommendStatistics,
  RiskSetting,
  RiskStatistics,
  SettleRequest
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

const normalizeDaily = (list: RawDailyStat[]): DailyStatItem[] => {
  const statMap = new Map<string, DailyStatItem>()
  list.forEach(raw => {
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
  return Array.from(statMap.values()).sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * 获取指定日期区间的按日统计，区间内没有投注的日期补 0
 */
export const fetchDailyRange = async (startDate: string, endDate: string): Promise<DailyStatItem[]> => {
  const res = await api.get('/betting/statistics/daily', {
    params: { startDate, endDate }
  }) as ApiResponse<RawDailyStat[]>

  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取趋势数据失败')
  }

  const statMap = new Map(normalizeDaily(res.data).map(item => [item.date, item]))
  const result: DailyStatItem[] = []
  const end = dayjs(endDate)
  for (let cursor = dayjs(startDate); !cursor.isAfter(end, 'day'); cursor = cursor.add(1, 'day')) {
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

/** 获取按日统计，指定周期会补齐区间内没有投注的日期（值为 0） */
export const fetchDailyTrend = async (period: StatisticsPeriod = 'all'): Promise<DailyStatItem[]> => {
  if (period === 'all') {
    const res = await api.get('/betting/statistics/daily') as ApiResponse<RawDailyStat[]>
    if (res.code !== 200 || !res.data) {
      throw new Error(res.message || '获取趋势数据失败')
    }
    return normalizeDaily(res.data)
  }

  const range = resolvePeriodRange(period)
  return fetchDailyRange(range.startDate as string, range.endDate as string)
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

/** 获取纪律复盘统计（评分、五维、洞察、理由/信心分组） */
export const fetchDisciplineStats = async (): Promise<DisciplineStatistics> => {
  const res = await api.get('/betting/statistics/discipline') as ApiResponse<DisciplineStatistics>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取纪律复盘数据失败')
  }
  return res.data
}

/** 获取资金守卫规则（未配置时后端返回默认规则） */
export const fetchRiskSetting = async (): Promise<RiskSetting> => {
  const res = await api.get('/user/setting') as ApiResponse<RiskSetting>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取资金守卫规则失败')
  }
  return res.data
}

/** 保存资金守卫规则 */
export const saveRiskSetting = async (setting: RiskSetting): Promise<RiskSetting> => {
  const res = await api.put('/user/setting', setting) as ApiResponse<RiskSetting>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '保存资金守卫规则失败')
  }
  return res.data
}

/** 获取资金守卫风险仪表盘统计 */
export const fetchRiskStats = async (): Promise<RiskStatistics> => {
  const res = await api.get('/betting/statistics/risk') as ApiResponse<RiskStatistics>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取风险统计失败')
  }
  return res.data
}

/** 拉取全部投注记录（用于赔率画像等本地聚合分析） */
export const fetchAllBetRecords = async (): Promise<BetRecord[]> => {
  const res = await api.get('/betting/records', {
    params: { current: 1, size: 1000 }
  }) as ApiResponse<{ records: any[] }>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取投注记录失败')
  }
  return (res.data.records || []).map(toBetRecord)
}

/** 获取跟单归因统计 */
export const fetchRecommendStats = async (): Promise<RecommendStatistics> => {
  const res = await api.get('/recommend/statistics') as ApiResponse<RecommendStatistics>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取跟单归因统计失败')
  }
  return res.data
}

/** 获取最近 N 条投注记录（仪表板专用，不写入 records store 的分页状态） */
export const fetchRecentRecords = async (size = 5): Promise<BetRecord[]> => {
  const res = await api.get('/betting/records', {
    params: { current: 1, size }
  }) as ApiResponse<{ records: any[] }>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取最近投注记录失败')
  }
  return (res.data.records || []).map(toBetRecord)
}

/** 获取待结算（待开奖）投注记录 */
export const fetchPendingRecords = async (): Promise<BetRecord[]> => {
  const res = await api.get('/betting/records/pending') as ApiResponse<any[]>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '获取待结算记录失败')
  }
  return res.data.map(toBetRecord)
}

/** 批量结算投注记录 */
export const settleRecords = async (requests: SettleRequest[]): Promise<void> => {
  const res = await api.post('/betting/records/settle', requests) as ApiResponse<string>
  if (res.code !== 200) {
    throw new Error(res.message || '结算失败')
  }
}
