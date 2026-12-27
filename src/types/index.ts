// 用户类型
export interface User {
  id: number
  username: string
  email: string
  avatar?: string
  nickname?: string
  createdAt: string
  lastLoginAt?: string
}

// 投注记录类型
export interface BetRecord {
  id: number
  userId: number
  date: string
  sportType: '足球' | '篮球'
  league: string
  homeTeam: string
  awayTeam: string
  betType: '胜平负' | '让球' | '大小球' | '比分' | '总进球'
  betOption: string
  betAmount: number
  odds: number
  result: '待开奖' | '中奖' | '未中奖' | '走水'
  actualWinning?: number
  homeScore?: number | null
  awayScore?: number | null
  profit?: number
  /** 投注理由：情报/模型/跟单/感觉（选填，用于纪律复盘） */
  reasonType?: string
  /** 信心等级 1-5（选填） */
  confidence?: number
  /** 是否计划内（选填） */
  isPlanned?: boolean
  /** 资金守卫拦截后仍强行记录（选填，复盘留痕） */
  riskOverride?: boolean
  createdAt: string
  updatedAt: string
}

// 统计数据类型
export interface Statistics {
  totalBets: number
  totalAmount: number
  totalWinning: number
  netProfit: number
  winRate: number
  avgBetAmount: number
  bestDay: string
  worstDay: string
}

// 后端统一统计接口返回（仪表板 / 数据统计 / 个人资料共用）
export interface OverviewStatistics {
  totalBets: number
  totalAmount: number
  totalWinning: number
  netProfit: number
  /** 胜率，百分比数值，例如 66.67 */
  winRate: number
  avgBetAmount: number
  winCount: number
  loseCount: number
  pendingCount: number
}

// 按日统计（趋势图、月度统计、星期分布共用）
export interface DailyStatItem {
  /** yyyy-MM-dd */
  date: string
  betCount: number
  winCount: number
  betAmount: number
  winAmount: number
  netProfit: number
}

// 按联赛 / 投注类型分组统计
export interface GroupStatItem {
  name: string
  betCount: number
  totalAmount: number
  totalWinning: number
  netProfit: number
  winCount: number
  loseCount: number
  /** 胜率，百分比数值，例如 66.67 */
  winRate: number
  avgOdds: number
  /** 投资回报率（小数），例如 0.12 表示 12% */
  roi: number
}

// 纪律复盘：评分维度
export interface DisciplineDimension {
  key: string
  name: string
  score: number
  description: string
}

// 纪律复盘：按理由 / 信心等级分组
export interface DisciplineGroupStat {
  label: string
  betCount: number
  winCount: number
  /** 胜率，百分比数值 */
  winRate: number
  totalAmount: number
  netProfit: number
}

// 纪律复盘统计
export interface DisciplineStatistics {
  totalBets: number
  filledCount: number
  fillRate: number
  disciplineScore: number
  dimensions: DisciplineDimension[]
  insights: string[]
  reasonStats: DisciplineGroupStat[]
  confidenceStats: DisciplineGroupStat[]
}

// 资金守卫规则（落库 user_setting）
export interface RiskSetting {
  bankroll: number
  maxSingleBetPct: number
  dailyStopLoss: number
  weeklyStopLoss: number
  cooldownLosses: number
}

// 资金守卫风险仪表盘统计
export interface RiskStatistics extends RiskSetting {
  maxSingleBetAmount: number
  todayBetAmount: number
  todayNetProfit: number
  todayLoss: number
  todayStopRemaining: number
  weekBetAmount: number
  weekNetProfit: number
  weekLoss: number
  weekStopRemaining: number
  monthBetAmount: number
  monthNetProfit: number
  currentDrawdown: number
  maxDrawdown: number
  maxDrawdownPct: number
  /** 正数连盈、负数连亏 */
  currentStreak: number
  streakType: 'WIN' | 'LOSE' | 'NONE'
  currentLoseStreak: number
  dailyStopTriggered: boolean
  weeklyStopTriggered: boolean
  cooldownTriggered: boolean
  riskLevel: 'safe' | 'warning' | 'danger'
  riskOverrideCount: number
  alerts: string[]
}

// 赔率画像：区间汇总
export interface OddsBucketStat {
  label: string
  minOdds: number
  maxOdds: number
  betCount: number
  winCount: number
  winRate: number
  /** 该区间平均赔率对应的盈亏平衡胜率（1 / avgOdds × 100） */
  breakEvenWinRate: number
  avgOdds: number
  totalAmount: number
  netProfit: number
  /** 小数，例如 0.12 表示 12% */
  roi: number
  /** 实际胜率低于盈亏平衡胜率（样本量 >= 3） */
  losing: boolean
}

// 赔率画像：散点数据
export interface OddsPoint {
  label: string
  odds: number
  /** 单笔实际胜率：中奖 100，未中奖 0 */
  winRateActual: number
  betAmount: number
  profit: number
  result: string
}

// 跟单归因：推荐人排行榜
export interface RecommenderRank {
  recommender: string
  total: number
  winCount: number
  loseCount: number
  pendingCount: number
  winRate: number
  roi: number
  profit: number
  maxRedStreak: number
  maxBlackStreak: number
  trend: { date: string; value: number }[]
  sampleInsufficient: boolean
}

// 跟单归因：收益归因
export interface FollowGroup {
  recommender: string
  betCount: number
  totalAmount: number
  netProfit: number
}

export interface FollowAttribution {
  totalProfit: number
  followProfit: number
  selfProfit: number
  byRecommender: FollowGroup[]
  matchedBetCount: number
  selfBetCount: number
}

// 跟单归因：偏差明细
export interface DeviationItem {
  date: string
  matchDesc: string
  recommender: string
  recommendation: string
  recommendResult: string
  betOption: string
  betAmount: number
  profit: number
  type: string
  description: string
}

// 跟单归因：回测曲线
export interface BacktestSeries {
  name: string
  data: number[]
}

export interface RecommendStatistics {
  rankings: RecommenderRank[]
  attribution: FollowAttribution
  deviations: DeviationItem[]
  backtest: { dates: string[]; series: BacktestSeries[] }
  insights: string[]
}

// 一键结算请求
export interface SettleRequest {
  id: number
  result: 1 | 2 | 3
  winAmount?: number
  homeScore?: number | null
  awayScore?: number | null
}

// 图表数据类型
export interface ChartData {
  labels: string[]
  datasets: {
    label: string
    data: number[]
    backgroundColor?: string[]
    borderColor?: string
    fill?: boolean
  }[]
}

// API响应类型 - 匹配后端Result格式
export interface ApiResponse<T = any> {
  code: number
  message: string
  data?: T
  timestamp: number
}

// 分页参数
export interface PaginationParams {
  page: number
  pageSize: number
  total?: number
}

// 搜索筛选参数
export interface SearchParams {
  dateRange?: [string, string]
  sportType?: string
  league?: string
  betType?: string
  result?: string
  keyword?: string
}