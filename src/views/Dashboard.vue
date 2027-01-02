<template>
  <div class="dashboard">
    <!-- 页面标题和欢迎信息 -->
    <div class="page-header">
      <div class="welcome-section">
        <h1 class="page-title">仪表板</h1>
        <p class="welcome-text">欢迎回来！这里是您的投注数据概览</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="$router.push('/records')">
          <el-icon><Plus /></el-icon>
          添加记录
        </el-button>
        <el-button type="warning" @click="$router.push('/settle')">
          <el-icon><CircleCheck /></el-icon>
          待结算 {{ pendingCount }} 单
        </el-button>
        <el-button @click="refreshData" :loading="recentLoading">
          <el-icon><Refresh /></el-icon>
          刷新数据
        </el-button>
      </div>
    </div>

      <!-- 统计卡片 -->
      <div class="stats-grid">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon total">
              <el-icon><Document /></el-icon>
            </div>
            <div class="stat-info">
              <h3>{{ stats.totalBets }}</h3>
              <p>总投注次数</p>
            </div>
          </div>
        </el-card>
        
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon amount">
              <el-icon><Money /></el-icon>
            </div>
            <div class="stat-info">
              <h3>¥{{ stats.totalAmount.toLocaleString() }}</h3>
              <p>总投注金额</p>
            </div>
          </div>
        </el-card>
        
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon winning">
              <el-icon><Trophy /></el-icon>
            </div>
            <div class="stat-info">
              <h3>¥{{ stats.totalWinning.toLocaleString() }}</h3>
              <p>总中奖金额</p>
            </div>
          </div>
        </el-card>
        
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon profit" :class="{ negative: stats.netProfit < 0 }">
              <el-icon><TrendCharts /></el-icon>
            </div>
            <div class="stat-info">
              <h3 :class="{ 'text-green-500': stats.netProfit < 0, 'text-red-500': stats.netProfit > 0 }">
                ¥{{ stats.netProfit.toLocaleString() }}
              </h3>
              <p>净收益</p>
            </div>
          </div>
        </el-card>
      </div>
      
      <!-- 资金守卫 · 风险仪表盘 -->
      <el-card class="risk-card" v-loading="riskLoading">
        <template #header>
          <div class="card-header">
            <span>资金守卫 · 风险仪表盘</span>
            <div class="risk-header-actions">
              <el-tag :type="riskTagType" effect="dark">{{ riskLevelText }}</el-tag>
              <el-button size="small" @click="$router.push('/profile')">调整规则</el-button>
            </div>
          </div>
        </template>

        <div v-if="riskStats" class="risk-body">
          <div class="risk-metrics">
            <div class="risk-metric">
              <div class="risk-metric-label">当前回撤</div>
              <div class="risk-metric-value" :class="{ 'text-green-500': riskStats.currentDrawdown > 0 }">
                ¥{{ riskStats.currentDrawdown.toLocaleString() }}
              </div>
              <div class="risk-metric-sub">本金 ¥{{ riskStats.bankroll.toLocaleString() }}</div>
            </div>
            <div class="risk-metric">
              <div class="risk-metric-label">最大回撤 MDD</div>
              <div class="risk-metric-value text-green-500">¥{{ riskStats.maxDrawdown.toLocaleString() }}</div>
              <div class="risk-metric-sub">峰值回落 {{ riskStats.maxDrawdownPct }}%</div>
            </div>
            <div class="risk-metric">
              <div class="risk-metric-label">当前连亏 / 连盈</div>
              <div
                class="risk-metric-value"
                :class="riskStats.currentStreak < 0 ? 'text-green-500' : riskStats.currentStreak > 0 ? 'text-red-500' : ''"
              >
                {{ riskStats.streakType === 'LOSE' ? `连亏 ${Math.abs(riskStats.currentStreak)} 笔` : riskStats.streakType === 'WIN' ? `连盈 ${riskStats.currentStreak} 笔` : '—' }}
              </div>
              <div class="risk-metric-sub">冷静期阈值 {{ riskStats.cooldownLosses }} 笔</div>
            </div>
            <div class="risk-metric">
              <div class="risk-metric-label">距单日止损线</div>
              <div class="risk-metric-value" :class="{ 'text-green-500': riskStats.dailyStopTriggered }">
                ¥{{ riskStats.todayStopRemaining.toLocaleString() }}
              </div>
              <div class="risk-metric-sub">今日已亏 ¥{{ riskStats.todayLoss.toLocaleString() }}</div>
            </div>
            <div class="risk-metric">
              <div class="risk-metric-label">距单周止损线</div>
              <div class="risk-metric-value" :class="{ 'text-green-500': riskStats.weeklyStopTriggered }">
                ¥{{ riskStats.weekStopRemaining.toLocaleString() }}
              </div>
              <div class="risk-metric-sub">本周已亏 ¥{{ riskStats.weekLoss.toLocaleString() }}</div>
            </div>
          </div>

          <div class="risk-alerts">
            <el-alert
              v-for="(alert, index) in riskStats.alerts"
              :key="index"
              :title="alert"
              :type="riskStats.riskLevel === 'danger' ? 'error' : 'warning'"
              :closable="false"
              show-icon
            />
            <div v-if="riskStats.alerts.length === 0" class="risk-safe-tip">
              当前各项风控指标正常，保持节奏。单注上限 ¥{{ riskStats.maxSingleBetAmount.toLocaleString() }}（{{ riskStats.maxSingleBetPct }}% 本金）。
            </div>
          </div>
        </div>
        <el-empty v-else-if="!riskLoading" description="暂无风险数据" :image-size="60" />
      </el-card>

      <!-- 图表区域 -->
      <div class="charts-grid">
        <el-card class="chart-card">
          <template #header>
            <div class="card-header">
              <span>投注趋势</span>
              <el-select v-model="trendPeriod" size="small" style="width: 120px" @change="loadTrend">
                <el-option label="全部时间" value="all" />
                <el-option label="最近7天" value="7days" />
                <el-option label="最近30天" value="30days" />
                <el-option label="最近3个月" value="3months" />
              </el-select>
            </div>
          </template>
          <div class="chart-container">
            <v-chart :option="trendChartOption" />
            <div v-if="!trendLoading && !hasTrendData" class="chart-empty">所选周期内暂无投注数据</div>
          </div>
        </el-card>
        
        <el-card class="chart-card">
          <template #header>
            <span>投注类型分布</span>
          </template>
          <div class="chart-container">
            <v-chart :option="pieChartOption" />
          </div>
        </el-card>
      </div>
      
      <!-- 最近记录 -->
      <el-card class="recent-records">
        <template #header>
          <div class="card-header">
            <span>最近投注记录</span>
            <el-button type="primary" size="small" @click="$router.push('/records')">
              查看全部
            </el-button>
          </div>
        </template>
        
        <!-- 无数据提示 -->
        <div v-if="recentRecords.length === 0 && !recentLoading" class="empty-state">
          <el-empty 
            description="暂无投注记录" 
            :image-size="120"
          >
            <el-button type="primary" @click="$router.push('/records')">
              添加第一条记录
            </el-button>
          </el-empty>
        </div>
        
        <!-- 加载状态 -->
        <div v-else-if="recentLoading" class="loading-state">
          <el-skeleton :rows="3" animated />
        </div>
        
        <!-- 数据表格 -->
        <el-table v-else :data="recentRecords" style="width: 100%">
          <el-table-column prop="date" label="日期" width="120" />
          <el-table-column prop="sportType" label="运动类型" width="100" />
          <el-table-column prop="league" label="联赛" width="150" />
          <el-table-column label="对阵" width="200">
            <template #default="{ row }">
              {{ row.homeTeam }} vs {{ row.awayTeam }}
            </template>
          </el-table-column>
          <el-table-column prop="betType" label="投注类型" width="120" />
          <el-table-column prop="betAmount" label="投注金额" width="120">
            <template #default="{ row }">
              ¥{{ row.betAmount }}
            </template>
          </el-table-column>
          <el-table-column prop="result" label="结果" width="100">
            <template #default="{ row }">
              <el-tag
                :type="row.result === '中奖' ? 'danger' : row.result === '未中奖' ? 'success' : 'info'"
              >
                {{ row.result }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="profit" label="盈亏" width="120">
            <template #default="{ row }">
              <span :class="{ 'text-green-500': row.profit < 0, 'text-red-500': row.profit > 0 }">
                ¥{{ row.profit }}
              </span>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart, PieChart } from 'echarts/charts'
import {
  TooltipComponent,
  LegendComponent,
  GridComponent
} from 'echarts/components'
import VChart from 'vue-echarts'
import {
  Document,
  Money,
  Trophy,
  TrendCharts,
  Plus,
  Refresh,
  CircleCheck
} from '@element-plus/icons-vue'
import {
  createEmptyOverview,
  fetchBetTypeStats,
  fetchDailyTrend,
  fetchOverviewStats,
  fetchRecentRecords,
  fetchRiskStats,
  fetchPendingRecords,
  type StatisticsPeriod
} from '@/utils/statistics'
import type { BetRecord, DailyStatItem, GroupStatItem, RiskStatistics } from '@/types'

use([
  CanvasRenderer,
  LineChart,
  PieChart,
  TooltipComponent,
  LegendComponent,
  GridComponent
])

const PIE_COLORS = ['#409EFF', '#67C23A', '#E6A23C', '#F56C6C', '#909399']

const trendPeriod = ref<StatisticsPeriod>('all')
const stats = ref(createEmptyOverview())
const trendData = ref<DailyStatItem[]>([])
const betTypeData = ref<GroupStatItem[]>([])
const trendLoading = ref(false)
const riskStats = ref<RiskStatistics | null>(null)
const riskLoading = ref(false)
const pendingCount = ref(0)

const riskTagType = computed(() => {
  if (riskStats.value?.riskLevel === 'danger') return 'danger'
  if (riskStats.value?.riskLevel === 'warning') return 'warning'
  return 'success'
})

const riskLevelText = computed(() => {
  if (riskStats.value?.riskLevel === 'danger') return '已触发风控'
  if (riskStats.value?.riskLevel === 'warning') return '风险提示'
  return '风控正常'
})

// 最近 5 条记录（独立请求，避免把 records store 的 pageSize 改成 5）
const recentRecords = ref<BetRecord[]>([])
const recentLoading = ref(false)

const loadRecentRecords = async () => {
  recentLoading.value = true
  try {
    recentRecords.value = await fetchRecentRecords(5)
  } catch (error) {
    recentRecords.value = []
    ElMessage.error(error instanceof Error ? error.message : '最近投注记录加载失败')
  } finally {
    recentLoading.value = false
  }
}

// 所选周期内是否有投注数据
const hasTrendData = computed(() => trendData.value.some(item => item.betCount > 0))

// 概览统计（全部时间，与数据统计/个人资料同源）
const loadOverview = async () => {
  try {
    stats.value = await fetchOverviewStats('all')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '统计数据加载失败')
  }
}

// 投注类型分布（全部时间）
const loadBetType = async () => {
  try {
    betTypeData.value = await fetchBetTypeStats('all')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '投注类型分布加载失败')
  }
}

// 投注趋势（随周期选择器变化）
const loadTrend = async () => {
  trendLoading.value = true
  try {
    trendData.value = await fetchDailyTrend(trendPeriod.value)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '趋势数据加载失败')
  } finally {
    trendLoading.value = false
  }
}

// 投注趋势图表配置
const trendChartOption = computed(() => ({
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(50, 50, 50, 0.8)',
    borderColor: '#409EFF',
    borderWidth: 1,
    textStyle: {
      color: '#fff'
    }
  },
  legend: {
    data: ['投注金额', '中奖金额', '净收益'],
    bottom: 10,
    textStyle: {
      color: '#606266'
    }
  },
  grid: {
    left: '3%',
    right: '4%',
    bottom: '15%',
    top: '15%',
    containLabel: true
  },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: trendData.value.map(item => dayjs(item.date).format('M/D')),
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
    name: '金额(元)',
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
}))

// 投注类型分布图表配置
const pieChartOption = computed(() => ({
  tooltip: {
    trigger: 'item',
    formatter: '{a} <br/>{b}: {c}次 ({d}%)',
    backgroundColor: 'rgba(50, 50, 50, 0.8)',
    borderColor: '#409EFF',
    borderWidth: 1,
    textStyle: {
      color: '#fff'
    }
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
      data: betTypeData.value.length > 0
        ? betTypeData.value.map((item, index) => ({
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

// 资金守卫风险仪表盘
const loadRisk = async () => {
  riskLoading.value = true
  try {
    riskStats.value = await fetchRiskStats()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '风险数据加载失败')
  } finally {
    riskLoading.value = false
  }
}

// 刷新数据方法
const refreshData = async () => {
  await Promise.all([
    loadOverview(),
    loadBetType(),
    loadTrend(),
    loadRisk(),
    loadRecentRecords(),
    fetchPendingRecords().then(list => { pendingCount.value = list.length }).catch(() => { pendingCount.value = 0 })
  ])
}

onMounted(() => {
  refreshData()
})
</script>

<style scoped>
.dashboard {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.welcome-section {
  flex: 1;
}

.page-title {
  font-size: 28px;
  font-weight: bold;
  color: #303133;
  margin: 0 0 8px 0;
}

.welcome-text {
  font-size: 14px;
  color: #909399;
  margin: 0;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  margin-bottom: 20px;
}

.stat-card {
  border-radius: 8px;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: white;
}

.stat-icon.total {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.stat-icon.amount {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.stat-icon.winning {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
}

.stat-icon.profit {
  background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
}

.stat-icon.profit.negative {
  background: linear-gradient(135deg, #fa709a 0%, #fee140 100%);
}

.stat-info h3 {
  margin: 0;
  font-size: 24px;
  font-weight: bold;
  color: #303133;
}

.stat-info p {
  margin: 4px 0 0 0;
  font-size: 14px;
  color: #909399;
}

.charts-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 20px;
  margin-bottom: 20px;
}

.chart-card,
.risk-card {
  border-radius: 8px;
}

.risk-card {
  margin-bottom: 20px;
}

.risk-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.risk-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
}

.risk-metric {
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 12px 14px;
  background: #fafafa;
}

.risk-metric-label {
  font-size: 12px;
  color: #909399;
}

.risk-metric-value {
  font-size: 20px;
  font-weight: 700;
  color: #303133;
  margin: 4px 0;
}

.risk-metric-value.text-red-500 {
  color: #f56565;
}

.risk-metric-value.text-green-500 {
  color: #48bb78;
}

.risk-metric-sub {
  font-size: 12px;
  color: #909399;
}

.risk-alerts {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
}

.risk-safe-tip {
  font-size: 13px;
  color: #67c23a;
  padding: 4px 0;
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

.recent-records {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.stat-info h3.text-red-500 {
  color: #f56565;
}

.stat-info h3.text-green-500 {
  color: #48bb78;
}

.text-red-500 {
  color: #f56565;
}

.text-green-500 {
  color: #48bb78;
}

.empty-state, .loading-state {
  padding: 40px 20px;
}

.empty-state {
  text-align: center;
}

.loading-state {
  padding: 20px;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .dashboard {
    padding: 0 10px;
  }
  
  .page-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }
  
  .header-actions {
    width: 100%;
    justify-content: flex-end;
  }
  
  .stats-grid {
    grid-template-columns: 1fr;
  }
  
  .charts-grid {
    grid-template-columns: 1fr;
  }
  
  .page-title {
    font-size: 24px;
  }
}

@media (max-width: 480px) {
  .header-actions {
    flex-direction: column;
    width: 100%;
  }
  
  .header-actions .el-button {
    width: 100%;
  }
}
</style>