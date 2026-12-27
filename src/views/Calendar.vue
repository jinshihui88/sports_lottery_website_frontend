<template>
  <div class="calendar-page">
    <div class="page-header">
      <div class="header-title">
        <h2>年度盈亏热力图</h2>
        <p class="header-subtitle">
          {{ year }} 年 · 净收益
          <span :class="yearSummary.netProfit > 0 ? 'text-red-500' : yearSummary.netProfit < 0 ? 'text-green-500' : ''">
            {{ formatSignedMoney(yearSummary.netProfit) }}
          </span>
          · 投注 {{ yearSummary.totalBets }} 笔 · 点击有投注的日期查看当日明细
        </p>
      </div>
      <div class="header-actions">
        <el-date-picker
          v-model="year"
          type="year"
          value-format="YYYY"
          format="YYYY 年"
          :clearable="false"
          style="width: 130px"
          @change="handleYearChange"
        />
        <el-button :loading="loading" @click="loadYear()">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" :loading="reportLoading" @click="openAnnualReport">
          <el-icon><Document /></el-icon>
          生成年度投注报告
        </el-button>
      </div>
    </div>

    <!-- 年度统计卡 -->
    <div class="stats-grid">
      <el-card class="stat-card">
        <div class="stat-info">
          <div class="stat-value profit">{{ yearSummary.profitDays }} 天</div>
          <div class="stat-label">盈利天数</div>
        </div>
      </el-card>
      <el-card class="stat-card">
        <div class="stat-info">
          <div class="stat-value loss">{{ yearSummary.lossDays }} 天</div>
          <div class="stat-label">亏损天数</div>
        </div>
      </el-card>
      <el-card class="stat-card">
        <div class="stat-info">
          <div class="stat-value" :class="yearSummary.best ? 'profit' : ''">
            {{ yearSummary.best ? formatSignedMoney(yearSummary.best.netProfit) : '--' }}
          </div>
          <div class="stat-label">
            最佳单日<template v-if="yearSummary.best"> · {{ yearSummary.best.date }}</template>
          </div>
        </div>
      </el-card>
      <el-card class="stat-card">
        <div class="stat-info">
          <div class="stat-value" :class="yearSummary.worst ? 'loss' : ''">
            {{ yearSummary.worst ? formatSignedMoney(yearSummary.worst.netProfit) : '--' }}
          </div>
          <div class="stat-label">
            最差单日<template v-if="yearSummary.worst"> · {{ yearSummary.worst.date }}</template>
          </div>
        </div>
      </el-card>
    </div>

    <!-- 连红 / 连黑 streak 徽章 -->
    <div class="streak-row">
      <div class="streak-badge">
        <span class="streak-label">当前连红</span>
        <span class="streak-value profit">{{ streakSummary.currentRed }} 天</span>
      </div>
      <div class="streak-badge">
        <span class="streak-label">最长连红</span>
        <span class="streak-value profit">{{ streakSummary.maxRed }} 天</span>
      </div>
      <div class="streak-badge">
        <span class="streak-label">当前连黑</span>
        <span class="streak-value loss">{{ streakSummary.currentBlack }} 天</span>
      </div>
      <div class="streak-badge">
        <span class="streak-label">最长连黑</span>
        <span class="streak-value loss">{{ streakSummary.maxBlack }} 天</span>
      </div>
      <div class="streak-badge">
        <span class="streak-label">年度最佳 / 最惨单日</span>
        <span class="streak-value">
          <span class="profit">{{ yearSummary.best ? formatSignedMoney(yearSummary.best.netProfit) : '--' }}</span>
          <span class="sep">/</span>
          <span class="loss">{{ yearSummary.worst ? formatSignedMoney(yearSummary.worst.netProfit) : '--' }}</span>
        </span>
      </div>
    </div>

    <!-- 热力图 -->
    <el-card class="heatmap-card" v-loading="loading">
      <template #header>
        <div class="card-header">
          <span>{{ year }} 年每日盈亏</span>
          <span class="card-tip">颜色越深，当日盈亏金额越大</span>
        </div>
      </template>

      <div class="heatmap-container">
        <v-chart :option="heatmapOption" autoresize @click="handleChartClick" />
      </div>

      <div v-if="!loading && !hasYearData" class="chart-empty-tip">
        该年度暂无投注记录，切换年份或先到「投注记录」录入数据
      </div>

      <div class="legend-row">
        <div class="legend-group">
          <span class="legend-label">亏损</span>
          <span class="legend-hint">少</span>
          <span
            v-for="color in LOSS_COLORS"
            :key="color"
            class="legend-color"
            :style="{ backgroundColor: color }"
          />
          <span class="legend-hint">多</span>
        </div>
        <div class="legend-group">
          <span class="legend-color" :style="{ backgroundColor: EVEN_COLOR }" />
          <span class="legend-label">持平</span>
        </div>
        <div class="legend-group">
          <span class="legend-color" :style="{ backgroundColor: NO_BET_COLOR }" />
          <span class="legend-label">无投注</span>
        </div>
        <div class="legend-group">
          <span class="legend-label">盈利</span>
          <span class="legend-hint">少</span>
          <span
            v-for="color in PROFIT_COLORS"
            :key="color"
            class="legend-color"
            :style="{ backgroundColor: color }"
          />
          <span class="legend-hint">多</span>
        </div>
      </div>
    </el-card>

    <!-- 当日明细弹窗 -->
    <el-dialog
      v-model="showDayDetail"
      :title="`${selectedDate} 投注明细`"
      width="880px"
      destroy-on-close
    >
      <div v-loading="dayLoading">
        <div class="day-stats">
          <div class="day-stat-item">
            <div class="value">{{ daySummary.count }} 笔</div>
            <div class="label">投注笔数</div>
          </div>
          <div class="day-stat-item">
            <div class="value">¥{{ daySummary.totalAmount.toLocaleString() }}</div>
            <div class="label">投注金额</div>
          </div>
          <div class="day-stat-item">
            <div class="value">¥{{ daySummary.totalWinning.toLocaleString() }}</div>
            <div class="label">中奖金额</div>
          </div>
          <div class="day-stat-item">
            <div
              class="value"
              :class="daySummary.netProfit > 0 ? 'positive' : daySummary.netProfit < 0 ? 'negative' : ''"
            >
              {{ formatSignedMoney(daySummary.netProfit) }}
            </div>
            <div class="label">当日净收益</div>
          </div>
        </div>

        <el-table
          :data="dayRecords"
          border
          stripe
          style="width: 100%"
          empty-text="当日暂无投注记录"
        >
          <el-table-column label="赛事" min-width="180">
            <template #default="{ row }">
              {{ row.homeTeam }} vs {{ row.awayTeam }}
            </template>
          </el-table-column>
          <el-table-column prop="league" label="联赛" width="100" />
          <el-table-column label="玩法" width="130">
            <template #default="{ row }">
              {{ row.betType }} · {{ row.betOption }}
            </template>
          </el-table-column>
          <el-table-column label="投注额" width="100" align="right">
            <template #default="{ row }">
              ¥{{ row.betAmount.toLocaleString() }}
            </template>
          </el-table-column>
          <el-table-column label="赔率" width="80" align="center">
            <template #default="{ row }">
              {{ row.odds }}
            </template>
          </el-table-column>
          <el-table-column label="结果" width="90" align="center">
            <template #default="{ row }">
              <el-tag
                :type="row.result === '中奖' ? 'danger' : row.result === '未中奖' ? 'success' : 'info'"
                size="small"
              >
                {{ row.result }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="盈亏" width="100" align="right">
            <template #default="{ row }">
              <span
                :class="(row.profit || 0) > 0 ? 'text-red-500' : (row.profit || 0) < 0 ? 'text-green-500' : ''"
              >
                {{ formatSignedMoney(row.profit || 0) }}
              </span>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-dialog>

    <!-- 年度投注报告长图弹窗 -->
    <el-dialog
      v-model="showReport"
      :title="`${year} 年度投注报告`"
      width="820px"
      destroy-on-close
      class="report-dialog"
    >
      <div v-loading="reportLoading" class="report-body">
        <img v-if="posterUrl" :src="posterUrl" alt="年度投注报告长图" class="poster-preview" />
        <el-empty v-else description="报告生成中..." :image-size="80" />
      </div>
      <template #footer>
        <el-button @click="showReport = false">关闭</el-button>
        <a
          v-if="posterUrl"
          :href="posterUrl"
          :download="`${year}-年度投注报告.png`"
          class="poster-download"
        >
          <el-button type="primary">下载 PNG 长图</el-button>
        </a>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { HeatmapChart } from 'echarts/charts'
import { CalendarComponent, TooltipComponent, VisualMapComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { Document, Refresh } from '@element-plus/icons-vue'
import api from '@/utils/api'
import { formatSignedMoney } from '@/utils/format'
import { fetchAllBetRecords, fetchDailyRange, fetchDisciplineStats } from '@/utils/statistics'
import { renderAnnualReportPoster, type AnnualReportData } from '@/utils/reportPoster'
import { toBetRecord, type BettingRecordApiItem } from '@/stores/records'
import type { ApiResponse, BetRecord, DailyStatItem } from '@/types'

use([CanvasRenderer, HeatmapChart, CalendarComponent, TooltipComponent, VisualMapComponent])

// 红盈绿亏：盈利红色系（浅→深），亏损绿色系（浅→深）
const PROFIT_COLORS = ['#fbc4c4', '#f89898', '#f56c6c', '#e05252', '#c93b3b']
const LOSS_COLORS = ['#c9e8b8', '#95d475', '#67c23a', '#4da32a', '#3a8a1f']
const EVEN_COLOR = '#c8cdd5'
const NO_BET_COLOR = '#ebedf0'
const MONTH_LABELS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

interface HeatmapEventParams {
  value?: [string, number]
  name?: string
  data?: {
    stat?: DailyStatItem
  }
}

interface DayRecordPage {
  records: BettingRecordApiItem[]
  total: number
}

const year = ref(dayjs().format('YYYY'))
const yearData = ref<DailyStatItem[]>([])
const loading = ref(false)

const showDayDetail = ref(false)
const selectedDate = ref('')
const dayRecords = ref<BetRecord[]>([])
const dayLoading = ref(false)

const showReport = ref(false)
const posterUrl = ref('')
const reportLoading = ref(false)

const dailyMap = computed(() => new Map(yearData.value.map(item => [item.date, item])))

const betDays = computed(() => yearData.value.filter(item => item.betCount > 0))

const hasYearData = computed(() => betDays.value.length > 0)

const maxAbsProfit = computed(() => {
  const max = betDays.value.reduce((acc, item) => Math.max(acc, Math.abs(item.netProfit)), 0)
  return max > 0 ? max : 1
})

// 年度统计：盈利/亏损天数、最佳/最差单日、年度净收益与投注笔数
const yearSummary = computed(() => {
  const days = betDays.value
  const profitDays = days.filter(item => item.netProfit > 0).length
  const lossDays = days.filter(item => item.netProfit < 0).length
  const netProfit = days.reduce((acc, item) => acc + item.netProfit, 0)
  const totalBets = days.reduce((acc, item) => acc + item.betCount, 0)

  const best = days
    .filter(item => item.netProfit > 0)
    .sort((a, b) => b.netProfit - a.netProfit)[0] ?? null
  const worst = days
    .filter(item => item.netProfit < 0)
    .sort((a, b) => a.netProfit - b.netProfit)[0] ?? null

  return { profitDays, lossDays, netProfit, totalBets, best, worst }
})

// 连红 / 连黑天数（按有投注的日期连续统计）
const streakSummary = computed(() => {
  const days = betDays.value
  let currentRed = 0
  let currentBlack = 0
  let maxRed = 0
  let maxBlack = 0
  let red = 0
  let black = 0

  for (const item of days) {
    if (item.netProfit > 0) {
      red++
      black = 0
      maxRed = Math.max(maxRed, red)
    } else if (item.netProfit < 0) {
      black++
      red = 0
      maxBlack = Math.max(maxBlack, black)
    } else {
      red = 0
      black = 0
    }
  }
  if (days.length > 0) {
    const last = days[days.length - 1].netProfit
    if (last > 0) currentRed = red
    else if (last < 0) currentBlack = black
  }
  return { currentRed, currentBlack, maxRed, maxBlack }
})

// 当日汇总（由明细记录计算，口径与投注记录页一致）
const daySummary = computed(() => {
  const records = dayRecords.value
  const totalAmount = records.reduce((acc, item) => acc + item.betAmount, 0)
  const totalWinning = records.reduce(
    (acc, item) => acc + (item.result === '中奖' ? item.actualWinning || 0 : 0),
    0
  )
  const netProfit = records.reduce((acc, item) => acc + (item.profit || 0), 0)
  return { count: records.length, totalAmount, totalWinning, netProfit }
})

const heatmapOption = computed(() => {
  // 仅渲染有投注的日期，无投注日期沿用日历底色的 NO_BET_COLOR
  const data = betDays.value.map(item => ({
    value: [item.date, item.netProfit],
    stat: item
  }))

  return {
    // 热力图必须搭配 visualMap（ECharts 开发模式强校验），隐藏面板，
    // 用对称色阶把净收益映射为 绿(亏损) → 灰(持平) → 红(盈利)
    visualMap: {
      show: false,
      type: 'continuous',
      min: -maxAbsProfit.value,
      max: maxAbsProfit.value,
      inRange: {
        color: [
          ...LOSS_COLORS.slice().reverse(),
          EVEN_COLOR,
          ...PROFIT_COLORS
        ]
      }
    },
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(50, 50, 50, 0.85)',
      borderColor: '#409EFF',
      borderWidth: 1,
      textStyle: { color: '#fff' },
      formatter: (params: HeatmapEventParams) => {
        const stat = params.data?.stat
        if (!stat || stat.betCount === 0) {
          const date = Array.isArray(params.value) ? params.value[0] : params.name
          return `${date}<br/>无投注记录`
        }
        const profitColor = stat.netProfit > 0 ? '#ff8a8a' : stat.netProfit < 0 ? '#7ed87e' : '#dcdfe6'
        return [
          `<div style="font-weight:600;margin-bottom:4px">${stat.date}</div>`,
          `投注：${stat.betCount} 笔 / ¥${stat.betAmount.toLocaleString()}`,
          `中奖：${stat.winCount} 笔 / ¥${stat.winAmount.toLocaleString()}`,
          `净收益：<span style="color:${profitColor};font-weight:600">${formatSignedMoney(stat.netProfit)}</span>`
        ].join('<br/>')
      }
    },
    calendar: {
      range: year.value,
      top: 44,
      left: 44,
      right: 16,
      bottom: 12,
      cellSize: ['auto', 20],
      dayLabel: {
        firstDay: 1,
        nameMap: ['日', '一', '二', '三', '四', '五', '六'],
        color: '#909399',
        fontSize: 11
      },
      monthLabel: {
        nameMap: MONTH_LABELS,
        color: '#606266',
        fontSize: 12,
        margin: 10
      },
      yearLabel: { show: false },
      splitLine: { show: false },
      itemStyle: {
        color: NO_BET_COLOR,
        borderColor: '#ffffff',
        borderWidth: 2
      }
    },
    series: [
      {
        type: 'heatmap',
        coordinateSystem: 'calendar',
        data
      }
    ]
  }
})

// 年份切换：change 事件可能早于 v-model 更新，直接使用事件参数里的年份
const handleYearChange = (value: string | null) => {
  const nextYear = value ? String(value).slice(0, 4) : dayjs().format('YYYY')
  if (nextYear !== year.value) {
    year.value = nextYear
  }
  loadYear(nextYear)
}

const loadYear = async (targetYear?: string) => {
  const target = targetYear || year.value
  loading.value = true
  try {
    yearData.value = await fetchDailyRange(`${target}-01-01`, `${target}-12-31`)
  } catch (error) {
    yearData.value = []
    ElMessage.error(error instanceof Error ? error.message : '年度数据加载失败')
  } finally {
    loading.value = false
  }
}

const openDayDetail = async (date: string) => {
  selectedDate.value = date
  dayRecords.value = []
  showDayDetail.value = true
  dayLoading.value = true
  try {
    const res = await api.get('/betting/records', {
      params: { current: 1, size: 100, startDate: date, endDate: date }
    }) as ApiResponse<DayRecordPage>
    if (res.code !== 200 || !res.data) {
      throw new Error(res.message || '获取当日记录失败')
    }
    dayRecords.value = res.data.records.map(toBetRecord)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '获取当日记录失败')
  } finally {
    dayLoading.value = false
  }
}

const handleChartClick = (params: HeatmapEventParams) => {
  const rawDate = params.data?.stat?.date
    ?? (Array.isArray(params.value) ? params.value[0] : params.name)
  const date = String(rawDate || '').substring(0, 10)
  if (!date) return
  const stat = dailyMap.value.get(date)
  if (!stat || stat.betCount === 0) return
  openDayDetail(date)
}

const openAnnualReport = async () => {
  if (!hasYearData.value) {
    ElMessage.warning(`${year.value} 年暂无投注记录，无法生成报告`)
    return
  }
  showReport.value = true
  posterUrl.value = ''
  reportLoading.value = true
  try {
    const days = betDays.value
    const totalBets = days.reduce((acc, item) => acc + item.betCount, 0)
    const totalAmount = days.reduce((acc, item) => acc + item.betAmount, 0)
    const totalWinning = days.reduce((acc, item) => acc + item.winAmount, 0)
    const netProfit = days.reduce((acc, item) => acc + item.netProfit, 0)
    const winCount = days.reduce((acc, item) => acc + item.winCount, 0)
    const winRate = totalBets > 0 ? (winCount / totalBets) * 100 : 0
    const monthly = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, netProfit: 0 }))
    days.forEach(item => {
      const month = Number(item.date.slice(5, 7))
      if (month >= 1 && month <= 12) monthly[month - 1].netProfit += item.netProfit
    })

    let disciplineScore: number | null = null
    try {
      disciplineScore = (await fetchDisciplineStats()).disciplineScore
    } catch {
      // 纪律评分不可用时不影响报告生成
    }

    let favoriteLeague = ''
    try {
      const all = await fetchAllBetRecords()
      const counter = new Map<string, number>()
      all.filter(r => r.date.startsWith(`${year.value}-`)).forEach(r => {
        if (r.league) counter.set(r.league, (counter.get(r.league) || 0) + 1)
      })
      favoriteLeague = [...counter.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || ''
    } catch {
      // 联赛偏好不可用时留空
    }

    const profitText = formatSignedMoney(netProfit)
    const commentParts = [
      netProfit > 0
        ? `${year.value} 年，你用 ${totalBets} 笔记录换来 ${profitText} 的净收益，节奏掌握得不错。`
        : netProfit < 0
          ? `${year.value} 年，${totalBets} 笔记录合计 ${profitText}，复盘比急着追回更重要。`
          : `${year.value} 年，${totalBets} 笔记录打平，稳住了基本盘。`
    ]
    if (streakSummary.value.maxRed >= 3) {
      commentParts.push(`最长连红 ${streakSummary.value.maxRed} 天，顺境中敢于按判断出手。`)
    }
    if (streakSummary.value.maxBlack >= 3) {
      commentParts.push(`也曾经历 ${streakSummary.value.maxBlack} 天连黑，建议回看那些日子的理由与金额。`)
    }
    if (disciplineScore !== null) {
      commentParts.push(`纪律评分 ${disciplineScore} 分，${disciplineScore >= 70 ? '自律是你最稳定的优势。' : '补录理由/信心/计划内，让下一年的自己更清醒。'}`)
    }

    const report: AnnualReportData = {
      year: year.value,
      totalBets,
      totalAmount,
      totalWinning,
      netProfit,
      winRate,
      bestDayProfit: yearSummary.value.best?.netProfit || 0,
      worstDayProfit: yearSummary.value.worst?.netProfit || 0,
      maxRedStreak: streakSummary.value.maxRed,
      maxBlackStreak: streakSummary.value.maxBlack,
      favoriteLeague,
      disciplineScore,
      monthly: monthly.map(m => ({ ...m, netProfit: Math.round(m.netProfit * 100) / 100 })),
      comment: commentParts.join('')
    }
    posterUrl.value = renderAnnualReportPoster(report)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '报告生成失败')
    showReport.value = false
  } finally {
    reportLoading.value = false
  }
}

onMounted(() => {
  loadYear()
})
</script>

<style scoped>
.calendar-page {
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

.header-title h2 {
  margin: 0 0 8px 0;
  font-size: 28px;
  color: #303133;
}

.header-subtitle {
  margin: 0;
  font-size: 14px;
  color: #909399;
}

.header-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.stat-card {
  border-radius: 8px;
}

.stat-info {
  text-align: center;
}

.stat-value {
  font-size: 22px;
  font-weight: bold;
  color: #303133;
  margin-bottom: 6px;
}

.stat-value.profit {
  color: #f56565;
}

.stat-value.loss {
  color: #48bb78;
}

.stat-label {
  font-size: 13px;
  color: #909399;
}

.heatmap-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  color: #303133;
}

.card-tip {
  font-size: 12px;
  font-weight: normal;
  color: #909399;
}

.heatmap-container {
  height: 250px;
  width: 100%;
}

.heatmap-container :deep(.echarts) {
  width: 100%;
  height: 100%;
}

.chart-empty-tip {
  text-align: center;
  font-size: 13px;
  color: #909399;
  padding: 8px 0 4px;
}

.legend-row {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: center;
  justify-content: center;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid #f0f0f0;
}

.legend-group {
  display: flex;
  align-items: center;
  gap: 4px;
}

.legend-label {
  font-size: 13px;
  color: #606266;
  margin: 0 4px;
}

.legend-hint {
  font-size: 12px;
  color: #c0c4cc;
}

.legend-color {
  width: 14px;
  height: 14px;
  border-radius: 3px;
  display: inline-block;
}

.day-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 16px;
  padding: 16px;
  background: #f8f9fa;
  border-radius: 6px;
}

.day-stat-item {
  text-align: center;
}

.day-stat-item .value {
  font-size: 18px;
  font-weight: bold;
  color: #303133;
  margin-bottom: 4px;
}

.day-stat-item .value.positive {
  color: #f56565;
}

.day-stat-item .value.negative {
  color: #48bb78;
}

.day-stat-item .label {
  font-size: 12px;
  color: #909399;
}

.text-red-500 {
  color: #f56565;
}

.text-green-500 {
  color: #48bb78;
}

.streak-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 20px;
}

.streak-badge {
  flex: 1 1 160px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 10px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.streak-label {
  font-size: 12px;
  color: #909399;
}

.streak-value {
  font-size: 16px;
  font-weight: 700;
  color: #303133;
}

.streak-value.profit,
.streak-value .profit {
  color: #f56565;
}

.streak-value.loss,
.streak-value .loss {
  color: #48bb78;
}

.sep {
  margin: 0 6px;
  color: #c0c4cc;
}

.report-body {
  max-height: 68vh;
  overflow-y: auto;
  display: flex;
  justify-content: center;
  background: #f5f7fa;
  border-radius: 6px;
  padding: 12px;
}

.poster-preview {
  width: 100%;
  max-width: 460px;
  display: block;
  border-radius: 8px;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.12);
}

.poster-download {
  text-decoration: none;
  display: inline-block;
  margin-left: 12px;
}
</style>
