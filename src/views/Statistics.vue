<template>
  <div class="statistics-page">
    <!-- 页面标题 -->
    <div class="page-header">
      <h2>数据统计分析</h2>
      <div class="header-actions">
        <el-select v-model="timePeriod" @change="loadStatistics">
          <el-option label="全部时间" value="all" />
          <el-option label="最近7天" value="7days" />
          <el-option label="最近30天" value="30days" />
          <el-option label="最近3个月" value="3months" />
          <el-option label="最近6个月" value="6months" />
          <el-option label="最近1年" value="1year" />
        </el-select>
      </div>
    </div>

    <!-- 统计概览 -->
    <div class="stats-overview">
      <el-row :gutter="20">
        <el-col :span="6">
          <el-card class="stat-card">
            <div class="stat-item">
              <div class="stat-value">{{ overviewStats.totalBets }}</div>
              <div class="stat-label">总投注次数</div>
              <div class="stat-sub">中奖 {{ overviewStats.winCount }} · 未中奖 {{ overviewStats.loseCount }}</div>
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card class="stat-card">
            <div class="stat-item">
              <div class="stat-value">¥{{ overviewStats.totalAmount.toLocaleString() }}</div>
              <div class="stat-label">总投注金额</div>
              <div class="stat-sub">单均 ¥{{ overviewStats.avgBetAmount.toLocaleString() }}</div>
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card class="stat-card">
            <div class="stat-item">
              <div class="stat-value">{{ overviewStats.winRate.toFixed(1) }}%</div>
              <div class="stat-label">胜率</div>
              <div class="stat-sub">中奖 {{ overviewStats.winCount }} 次</div>
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card class="stat-card">
            <div class="stat-item">
              <div
                class="stat-value"
                :class="{ 'positive': overviewStats.netProfit > 0, 'negative': overviewStats.netProfit < 0 }"
              >
                ¥{{ overviewStats.netProfit.toLocaleString() }}
              </div>
              <div class="stat-label">净收益</div>
              <div
                class="stat-sub"
                :class="{ 'positive': roi >= 0, 'negative': roi < 0 }"
              >
                投资回报率 {{ roi >= 0 ? '+' : '' }}{{ roi.toFixed(1) }}%
              </div>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </div>

    <!-- 图表区域 -->
    <div class="charts-section">
      <el-row :gutter="20">
        <!-- 投注趋势图 -->
        <el-col :span="16">
          <el-card class="chart-card">
            <template #header>
              <div class="card-header">
                <span>投注趋势分析</span>
                <el-radio-group v-model="trendType" size="small">
                  <el-radio-button label="amount">金额</el-radio-button>
                  <el-radio-button label="count">次数</el-radio-button>
                  <el-radio-button label="profit">盈亏</el-radio-button>
                </el-radio-group>
              </div>
            </template>
            <div class="chart-container">
              <v-chart :option="trendChartOption" />
              <div v-if="!loading && !hasTrendData" class="chart-empty">所选周期内暂无投注数据</div>
            </div>
          </el-card>
        </el-col>

        <!-- 投注类型分布 -->
        <el-col :span="8">
          <el-card class="chart-card">
            <template #header>
              <span>投注类型分布</span>
            </template>
            <div class="chart-container">
              <v-chart :option="pieChartOption" />
            </div>
          </el-card>
        </el-col>
      </el-row>

      <el-row :gutter="20" style="margin-top: 20px">
        <!-- 联赛胜率分析 -->
        <el-col :span="12">
          <el-card class="chart-card">
            <template #header>
              <span>联赛胜率分析</span>
            </template>
            <div class="chart-container">
              <v-chart :option="leagueChartOption" />
            </div>
          </el-card>
        </el-col>

        <!-- 投注时间分布 -->
        <el-col :span="12">
          <el-card class="chart-card">
            <template #header>
              <span>投注时间分布</span>
            </template>
            <div class="chart-container">
              <v-chart :option="timeDistributionOption" />
            </div>
          </el-card>
        </el-col>
      </el-row>
    </div>

    <!-- 详细分析表格 -->
    <el-card class="analysis-table">
      <template #header>
        <div class="card-header">
          <span>详细分析数据</span>
          <el-button type="primary" size="small" @click="exportAnalysis">
            <el-icon><Download /></el-icon>
            导出分析报告
          </el-button>
        </div>
      </template>

      <el-tabs v-model="activeTab">
        <el-tab-pane label="按联赛统计" name="league">
          <div v-if="leagueAnalysis.length === 0" class="empty-state">
            <el-empty description="暂无联赛数据" />
          </div>
          <el-table v-else :data="leagueAnalysis" style="width: 100%">
            <el-table-column prop="name" label="联赛" width="150" />
            <el-table-column prop="betCount" label="投注次数" width="100" />
            <el-table-column prop="totalAmount" label="投注金额" width="120">
              <template #default="{ row }">
                ¥{{ row.totalAmount.toLocaleString() }}
              </template>
            </el-table-column>
            <el-table-column prop="winCount" label="中奖次数" width="100" />
            <el-table-column prop="winRate" label="胜率" width="100">
              <template #default="{ row }">
                {{ row.winRate.toFixed(1) }}%
              </template>
            </el-table-column>
            <el-table-column prop="totalWinning" label="中奖金额" width="120">
              <template #default="{ row }">
                ¥{{ row.totalWinning.toLocaleString() }}
              </template>
            </el-table-column>
            <el-table-column prop="netProfit" label="净收益" width="120">
              <template #default="{ row }">
                <span :class="{ 'text-green-500': row.netProfit < 0, 'text-red-500': row.netProfit > 0 }">
                  ¥{{ row.netProfit.toLocaleString() }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="roi" label="投资回报率" width="120">
              <template #default="{ row }">
                <span :class="{ 'text-green-500': row.roi < 0, 'text-red-500': row.roi > 0 }">
                  {{ (row.roi * 100).toFixed(2) }}%
                </span>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="按投注类型统计" name="betType">
          <div v-if="betTypeAnalysis.length === 0" class="empty-state">
            <el-empty description="暂无投注类型数据" />
          </div>
          <el-table v-else :data="betTypeAnalysis" style="width: 100%">
            <el-table-column prop="name" label="投注类型" width="120" />
            <el-table-column prop="betCount" label="投注次数" width="100" />
            <el-table-column prop="totalAmount" label="投注金额" width="120">
              <template #default="{ row }">
                ¥{{ row.totalAmount.toLocaleString() }}
              </template>
            </el-table-column>
            <el-table-column prop="winCount" label="中奖次数" width="100" />
            <el-table-column prop="winRate" label="胜率" width="100">
              <template #default="{ row }">
                {{ row.winRate.toFixed(1) }}%
              </template>
            </el-table-column>
            <el-table-column prop="avgOdds" label="平均赔率" width="100">
              <template #default="{ row }">
                {{ row.avgOdds.toFixed(2) }}
              </template>
            </el-table-column>
            <el-table-column prop="netProfit" label="净收益" width="120">
              <template #default="{ row }">
                <span :class="{ 'text-green-500': row.netProfit < 0, 'text-red-500': row.netProfit > 0 }">
                  ¥{{ row.netProfit.toLocaleString() }}
                </span>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="月度统计" name="monthly">
          <div v-if="monthlyAnalysis.length === 0" class="empty-state">
            <el-empty description="暂无月度数据" />
          </div>
          <el-table v-else :data="monthlyAnalysis" style="width: 100%">
            <el-table-column prop="month" label="月份" width="100" />
            <el-table-column prop="totalBets" label="投注次数" width="100" />
            <el-table-column prop="totalAmount" label="投注金额" width="120">
              <template #default="{ row }">
                ¥{{ row.totalAmount.toLocaleString() }}
              </template>
            </el-table-column>
            <el-table-column prop="winRate" label="胜率" width="100">
              <template #default="{ row }">
                {{ row.winRate.toFixed(1) }}%
              </template>
            </el-table-column>
            <el-table-column prop="netProfit" label="净收益" width="120">
              <template #default="{ row }">
                <span :class="{ 'text-green-500': row.netProfit < 0, 'text-red-500': row.netProfit > 0 }">
                  ¥{{ row.netProfit.toLocaleString() }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="bestDay" label="最佳单日" width="140" />
            <el-table-column prop="worstDay" label="最差单日" width="140" />
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'
import { Download } from '@element-plus/icons-vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart, PieChart, BarChart } from 'echarts/charts'
import {
  TooltipComponent,
  LegendComponent,
  GridComponent
} from 'echarts/components'
import VChart from 'vue-echarts'
import {
  createEmptyOverview,
  fetchBetTypeStats,
  fetchDailyTrend,
  fetchLeagueStats,
  fetchOverviewStats,
  type StatisticsPeriod
} from '@/utils/statistics'
import type { DailyStatItem, GroupStatItem, OverviewStatistics } from '@/types'

use([
  CanvasRenderer,
  LineChart,
  PieChart,
  BarChart,
  TooltipComponent,
  LegendComponent,
  GridComponent
])

const timePeriod = ref<StatisticsPeriod>('all')
const trendType = ref<'amount' | 'count' | 'profit'>('amount')
const activeTab = ref('league')
const loading = ref(false)

// 概览统计、趋势、分组统计统一来自后端聚合接口
const overviewStats = ref<OverviewStatistics>(createEmptyOverview())
const trendData = ref<DailyStatItem[]>([])
const leagueAnalysis = ref<GroupStatItem[]>([])
const betTypeAnalysis = ref<GroupStatItem[]>([])

// 投资回报率（净收益 / 总投注金额）
const roi = computed(() => {
  const { totalAmount, netProfit } = overviewStats.value
  return totalAmount > 0 ? (netProfit / totalAmount) * 100 : 0
})

// 所选周期内是否有投注数据
const hasTrendData = computed(() => trendData.value.some(item => item.betCount > 0))

const loadStatistics = async () => {
  loading.value = true
  try {
    const [overview, trend, league, betType] = await Promise.all([
      fetchOverviewStats(timePeriod.value),
      fetchDailyTrend(timePeriod.value),
      fetchLeagueStats(timePeriod.value),
      fetchBetTypeStats(timePeriod.value)
    ])
    overviewStats.value = overview
    trendData.value = trend
    leagueAnalysis.value = league
    betTypeAnalysis.value = betType
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '统计数据加载失败')
  } finally {
    loading.value = false
  }
}

// 月度分析数据（由按日统计聚合）
const monthlyAnalysis = computed(() => {
  interface MonthAccumulator {
    month: string
    totalBets: number
    totalAmount: number
    winCount: number
    netProfit: number
    bestDay: string
    bestDayProfit: number
    worstDay: string
    worstDayProfit: number
  }

  const monthMap = new Map<string, MonthAccumulator>()

  trendData.value.forEach(day => {
    if (day.betCount === 0) return
    const month = day.date.substring(0, 7)
    if (!monthMap.has(month)) {
      monthMap.set(month, {
        month,
        totalBets: 0,
        totalAmount: 0,
        winCount: 0,
        netProfit: 0,
        bestDay: '-',
        bestDayProfit: -Infinity,
        worstDay: '-',
        worstDayProfit: Infinity
      })
    }

    const data = monthMap.get(month)!
    data.totalBets += day.betCount
    data.totalAmount += day.betAmount
    data.winCount += day.winCount
    data.netProfit += day.netProfit

    if (day.netProfit > data.bestDayProfit) {
      data.bestDayProfit = day.netProfit
      data.bestDay = `${day.date}（¥${day.netProfit.toLocaleString()}）`
    }
    if (day.netProfit < data.worstDayProfit) {
      data.worstDayProfit = day.netProfit
      data.worstDay = `${day.date}（¥${day.netProfit.toLocaleString()}）`
    }
  })

  return Array.from(monthMap.values())
    .map(data => ({
      month: data.month,
      totalBets: data.totalBets,
      totalAmount: data.totalAmount,
      winRate: data.totalBets > 0 ? (data.winCount / data.totalBets) * 100 : 0,
      netProfit: data.netProfit,
      bestDay: data.bestDay,
      worstDay: data.worstDay
    }))
    .sort((a, b) => b.month.localeCompare(a.month))
})

// 投注趋势图表配置（随周期与指标切换）
const trendChartOption = computed(() => {
  const labels = trendData.value.map(item => dayjs(item.date).format('M/D'))
  const common = {
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(50, 50, 50, 0.8)',
      borderColor: '#409EFF',
      borderWidth: 1,
      textStyle: {
        color: '#fff'
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '15%',
      top: '12%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLine: {
        lineStyle: {
          color: '#E4E7ED'
        }
      },
      axisLabel: {
        color: '#909399'
      }
    },
    yAxis: {
      type: 'value',
      name: trendType.value === 'count' ? '次数' : '金额(元)',
      nameTextStyle: {
        color: '#909399'
      },
      axisLine: {
        lineStyle: {
          color: '#E4E7ED'
        }
      },
      axisLabel: {
        color: '#909399'
      },
      splitLine: {
        lineStyle: {
          color: '#F2F6FC'
        }
      }
    }
  }

  if (trendType.value === 'count') {
    return {
      ...common,
      legend: {
        data: ['投注次数'],
        bottom: 10,
        textStyle: {
          color: '#606266'
        }
      },
      series: [
        {
          name: '投注次数',
          type: 'line',
          data: trendData.value.map(item => item.betCount),
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: {
            width: 3
          },
          itemStyle: {
            color: '#409EFF'
          }
        }
      ]
    }
  }

  if (trendType.value === 'profit') {
    return {
      ...common,
      legend: {
        data: ['净收益'],
        bottom: 10,
        textStyle: {
          color: '#606266'
        }
      },
      series: [
        {
          name: '净收益',
          type: 'line',
          data: trendData.value.map(item => item.netProfit),
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: {
            width: 3
          },
          itemStyle: {
            color: '#F56C6C'
          }
        }
      ]
    }
  }

  return {
    ...common,
    legend: {
      data: ['投注金额', '中奖金额', '净收益'],
      bottom: 10,
      textStyle: {
        color: '#606266'
      }
    },
    series: [
      {
        name: '投注金额',
        type: 'line',
        data: trendData.value.map(item => item.betAmount),
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: {
          width: 3
        },
        itemStyle: {
          color: '#409EFF'
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(64, 158, 255, 0.3)' },
              { offset: 1, color: 'rgba(64, 158, 255, 0.1)' }
            ]
          }
        }
      },
      {
        name: '中奖金额',
        type: 'line',
        data: trendData.value.map(item => item.winAmount),
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: {
          width: 3
        },
        itemStyle: {
          color: '#F56C6C'
        }
      },
      {
        name: '净收益',
        type: 'line',
        data: trendData.value.map(item => item.netProfit),
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: {
          width: 3
        },
        itemStyle: {
          color: '#E6A23C'
        }
      }
    ]
  }
})

const PIE_COLORS = ['#409EFF', '#67C23A', '#E6A23C', '#F56C6C', '#909399']

// 投注类型分布图表配置
const pieChartOption = computed(() => ({
  tooltip: {
    trigger: 'item',
    formatter: '{a} <br/>{b}: {c}次 ({d}%)'
  },
  legend: {
    type: 'scroll',
    orient: 'vertical',
    right: '5%',
    top: 'center',
    textStyle: {
      color: '#606266'
    }
  },
  series: [
    {
      name: '投注类型',
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['35%', '50%'],
      data: betTypeAnalysis.value.length > 0
        ? betTypeAnalysis.value.map((item, index) => ({
            value: item.betCount,
            name: item.name,
            itemStyle: { color: PIE_COLORS[index % PIE_COLORS.length] }
          }))
        : [{ value: 1, name: '暂无数据', itemStyle: { color: '#E4E7ED' } }],
      emphasis: {
        itemStyle: {
          shadowBlur: 10,
          shadowOffsetX: 0,
          shadowColor: 'rgba(0, 0, 0, 0.5)'
        }
      },
      label: {
        show: false
      },
      labelLine: {
        show: false
      }
    }
  ]
}))

// 联赛胜率图表配置
const leagueChartOption = computed(() => ({
  tooltip: {
    trigger: 'axis',
    axisPointer: {
      type: 'shadow'
    },
    formatter: (params: any) => {
      if (params && params[0]) {
        const data = params[0]
        return `${data.name}<br/>胜率: ${parseFloat(data.value).toFixed(1)}%`
      }
      return ''
    }
  },
  grid: {
    left: '3%',
    right: '4%',
    bottom: '10%',
    top: '15%',
    containLabel: true
  },
  xAxis: {
    type: 'category',
    data: leagueAnalysis.value.length > 0 ? leagueAnalysis.value.map(item => item.name) : ['暂无数据'],
    axisLabel: {
      interval: 0,
      rotate: leagueAnalysis.value.length > 5 ? 45 : 0
    }
  },
  yAxis: {
    type: 'value',
    name: '胜率(%)',
    max: 100,
    axisLabel: {
      formatter: '{value}%'
    }
  },
  series: [
    {
      name: '胜率',
      type: 'bar',
      data: leagueAnalysis.value.length > 0
        ? leagueAnalysis.value.map(item => Number(item.winRate.toFixed(1)))
        : [0],
      itemStyle: {
        color: '#409EFF'
      }
    }
  ]
}))

// 投注时间分布（按星期统计，由按日统计聚合）
const timeDistributionOption = computed(() => {
  const weekCounts = [0, 0, 0, 0, 0, 0, 0]
  trendData.value.forEach(day => {
    const weekday = dayjs(day.date).day()
    const index = weekday === 0 ? 6 : weekday - 1
    weekCounts[index] += day.betCount
  })

  return {
    tooltip: {
      trigger: 'axis'
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '10%',
      top: '15%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
    },
    yAxis: {
      type: 'value',
      name: '投注次数'
    },
    series: [
      {
        name: '投注次数',
        type: 'bar',
        data: weekCounts,
        itemStyle: {
          color: '#409EFF'
        }
      }
    ]
  }
})

const exportAnalysis = () => {
  ElMessage.info('导出功能开发中')
}

onMounted(() => {
  loadStatistics()
})
</script>

<style scoped>
.statistics-page {
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.page-header h2 {
  margin: 0;
  color: #303133;
}

.stats-overview {
  margin-bottom: 20px;
}

.stat-card {
  text-align: center;
  border-radius: 8px;
}

.stat-item {
  padding: 10px 0;
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: #303133;
  margin-bottom: 8px;
}

.stat-value.positive {
  color: #f56565;
}

.stat-value.negative {
  color: #48bb78;
}

.stat-sub {
  font-size: 12px;
  color: #909399;
}

.stat-sub.positive {
  color: #f56565;
}

.stat-sub.negative {
  color: #48bb78;
}

.stat-label {
  font-size: 14px;
  color: #909399;
  margin-bottom: 8px;
}

.charts-section {
  margin-bottom: 20px;
}

.chart-card {
  border-radius: 8px;
}

.chart-container {
  position: relative;
  height: 300px;
}

.chart-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #909399;
  font-size: 14px;
  background: rgba(255, 255, 255, 0.75);
  pointer-events: none;
}

.analysis-table {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.text-red-500 {
  color: #f56565;
}

.text-green-500 {
  color: #48bb78;
}

.empty-state {
  padding: 40px 20px;
  text-align: center;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .statistics-page {
    padding: 0 10px;
  }
  
  .page-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }
  
  .stats-overview .el-col {
    margin-bottom: 16px;
  }
  
  .charts-section .el-row {
    margin: 0;
  }
  
  .charts-section .el-col {
    margin-bottom: 16px;
  }
}
</style>