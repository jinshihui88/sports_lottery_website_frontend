// 用户类型
export interface User {
  id: number
  username: string
  email: string
  avatar?: string
  createdAt: string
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
  result: '待开奖' | '中奖' | '未中奖'
  actualWinning?: number
  profit?: number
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