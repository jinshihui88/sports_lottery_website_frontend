<template>
  <div class="odds-profile-page">
    <div class="page-header">
      <div>
        <h2>赔率画像 · 价值判断</h2>
        <p class="header-subtitle">从历史投注反推你的优势赔率区间，录入时可用 EV / 凯利计算器辅助决策</p>
      </div>
      <el-button :loading="loading" @click="loadData">
        <el-icon><Refresh /></el-icon>
        刷新数据
      </el-button>
    </div>

    <el-alert
      type="info"
      :closable="false"
      show-icon
      title="本页仅基于个人历史投注记录统计，用于复盘与记录辅助，不构成任何投注建议。"
      class="disclaimer"
    />

    <div class="summary-grid">
      <el-card class="summary-card">
        <div class="summary-label">有效样本</div>
        <div class="summary-value">{{ completedRecords.length }} 笔</div>
      </el-card>
      <el-card class="summary-card">
        <div class="summary-label">平均赔率</div>
        <div class="summary-value">{{ avgOdds.toFixed(2) }}</div>
      </el-card>
      <el-card class="summary-card">
        <div class="summary-label">整体 ROI</div>
        <div class="summary-value" :class="overallRoi > 0 ? 'text-red-500' : overallRoi < 0 ? 'text-green-500' : ''">
          {{ overallRoi >= 0 ? '+' : '' }}{{ (overallRoi * 100).toFixed(1) }}%
        </div>
      </el-card>
      <el-card class="summary-card">
        <div class="summary-label">盈利场次占比</div>
        <div class="summary-value">{{ profitableRate.toFixed(1) }}%</div>
      </el-card>
    </div>

    <el-card class="chart-card">
      <template #header>
        <div class="card-header">
          <span>赔率 — 胜率散点图</span>
          <span class="card-tip">气泡大小 = 投注金额，红色盈利 / 绿色亏损，蓝色虚线为盈亏平衡线（1 / 赔率）</span>
        </div>
      </template>
      <div class="chart-container">
        <v-chart v-if="points.length > 0" :option="scatterOption" autoresize />
        <div v-else-if="!loading" class="chart-empty">暂无已开奖的投注记录</div>
      </div>
    </el-card>

    <el-card class="table-card">
      <template #header>
        <div class="card-header">
          <span>赔率区间画像</span>
          <span class="card-tip">实际胜率低于盈亏平衡胜率（样本 ≥ 3）的区间标注为长期亏损</span>
        </div>
      </template>
      <el-table :data="buckets" border :loading="loading" style="width: 100%">
        <el-table-column prop="label" label="赔率区间" width="130" />
        <el-table-column prop="betCount" label="样本量" width="90" sortable />
        <el-table-column prop="avgOdds" label="平均赔率" width="100">
          <template #default="{ row }">{{ row.avgOdds ? row.avgOdds.toFixed(2) : '-' }}</template>
        </el-table-column>
        <el-table-column prop="winRate" label="实际胜率" width="110" sortable>
          <template #default="{ row }">{{ row.betCount ? row.winRate.toFixed(1) + '%' : '-' }}</template>
        </el-table-column>
        <el-table-column prop="breakEvenWinRate" label="平衡胜率" width="110">
          <template #default="{ row }">{{ row.avgOdds ? row.breakEvenWinRate.toFixed(1) + '%' : '-' }}</template>
        </el-table-column>
        <el-table-column prop="roi" label="ROI" width="110" sortable>
          <template #default="{ row }">
            <span :class="{ 'text-red-500': row.roi > 0, 'text-green-500': row.roi < 0 }">
              {{ row.betCount ? (row.roi >= 0 ? '+' : '') + (row.roi * 100).toFixed(1) + '%' : '-' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="netProfit" label="净收益" width="130" sortable>
          <template #default="{ row }">
            <span :class="{ 'text-red-500': row.netProfit > 0, 'text-green-500': row.netProfit < 0 }">
              {{ row.betCount ? (row.netProfit > 0 ? '+' : '') + '¥' + row.netProfit.toLocaleString() : '-' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="区间判断">
          <template #default="{ row }">
            <el-tag v-if="row.betCount === 0" type="info">暂无样本</el-tag>
            <el-tag v-else-if="row.betCount < 3" type="info">样本不足</el-tag>
            <el-tag v-else-if="row.losing" type="success" effect="dark">该区间长期亏损</el-tag>
            <el-tag v-else type="danger" effect="dark">跑赢平衡线</el-tag>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card v-if="insights.length > 0" class="insight-card">
      <template #header><span>赔率洞察</span></template>
      <ul class="insight-list">
        <li v-for="(item, index) in insights" :key="index">{{ item }}</li>
      </ul>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { ScatterChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { fetchAllBetRecords } from '@/utils/statistics'
import type { BetRecord, OddsBucketStat, OddsPoint } from '@/types'

use([CanvasRenderer, ScatterChart, LineChart, GridComponent, TooltipComponent, LegendComponent])

const BUCKETS: { label: string; min: number; max: number }[] = [
  { label: '1.0–1.2', min: 1.0, max: 1.2 },
  { label: '1.2–1.5', min: 1.2, max: 1.5 },
  { label: '1.5–2.0', min: 1.5, max: 2.0 },
  { label: '2.0–3.0', min: 2.0, max: 3.0 },
  { label: '3.0 以上', min: 3.0, max: Infinity }
]

const allRecords = ref<BetRecord[]>([])
const loading = ref(false)

const completedRecords = computed(() => allRecords.value.filter(r => r.result === '中奖' || r.result === '未中奖'))
const totalAmount = computed(() => completedRecords.value.reduce((sum, r) => sum + r.betAmount, 0))
const totalProfit = computed(() => completedRecords.value.reduce((sum, r) => sum + (r.profit || 0), 0))
const overallRoi = computed(() => totalAmount.value > 0 ? totalProfit.value / totalAmount.value : 0)
const avgOdds = computed(() => completedRecords.value.length > 0
  ? completedRecords.value.reduce((sum, r) => sum + r.odds, 0) / completedRecords.value.length
  : 0)
const profitableRate = computed(() => {
  if (completedRecords.value.length === 0) return 0
  const profitCount = completedRecords.value.filter(r => (r.profit || 0) > 0).length
  return profitCount / completedRecords.value.length * 100
})

const points = computed<OddsPoint[]>(() => completedRecords.value.map(r => ({
  label: `${r.date} ${r.homeTeam} vs ${r.awayTeam}`,
  odds: r.odds,
  winRateActual: r.result === '中奖' ? 100 : 0,
  betAmount: r.betAmount,
  profit: r.profit || 0,
  result: r.result
})))

const buckets = computed<OddsBucketStat[]>(() => BUCKETS.map(bucket => {
  const list = completedRecords.value.filter(r => r.odds >= bucket.min && r.odds < bucket.max)
  const betCount = list.length
  const winCount = list.filter(r => r.result === '中奖').length
  const amount = list.reduce((sum, r) => sum + r.betAmount, 0)
  const netProfit = list.reduce((sum, r) => sum + (r.profit || 0), 0)
  const avg = betCount > 0 ? list.reduce((sum, r) => sum + r.odds, 0) / betCount : 0
  const breakEvenWinRate = avg > 0 ? 100 / avg : 0
  const winRate = betCount > 0 ? winCount / betCount * 100 : 0
  return {
    label: bucket.label,
    minOdds: bucket.min,
    maxOdds: bucket.max,
    betCount,
    winCount,
    winRate,
    avgOdds: avg,
    breakEvenWinRate,
    totalAmount: amount,
    netProfit,
    roi: amount > 0 ? netProfit / amount : 0,
    losing: betCount >= 3 && winRate < breakEvenWinRate
  }
}))

const insights = computed(() => {
  const result: string[] = []
  const qualified = buckets.value.filter(b => b.betCount >= 3)
  if (qualified.length === 0) return result

  const best = [...qualified].sort((a, b) => b.roi - a.roi)[0]
  const worst = [...qualified].sort((a, b) => a.roi - b.roi)[0]
  if (best.roi > 0) {
    result.push(`「${best.label}」区间 ${best.betCount} 笔，实际胜率 ${best.winRate.toFixed(1)}% 高于平衡胜率 ${best.breakEvenWinRate.toFixed(1)}%，ROI +${(best.roi * 100).toFixed(1)}%，是你目前更有把握的赔率区间。`)
  }
  if (worst.losing) {
    result.push(`「${worst.label}」区间 ${worst.betCount} 笔，实际胜率 ${worst.winRate.toFixed(1)}% 低于平衡胜率 ${worst.breakEvenWinRate.toFixed(1)}%，ROI ${(worst.roi * 100).toFixed(1)}%，该区间长期亏损，建议减少出手。`)
  }
  const losingCount = qualified.filter(b => b.losing).length
  result.push(`共 ${qualified.length} 个达到样本量的赔率区间，其中 ${losingCount} 个跑输盈亏平衡线；胜率需要高于 1/赔率 才具备长期正期望。`)
  return result
})

const scatterOption = computed(() => {
  const maxOdds = Math.max(4, ...points.value.map(p => p.odds)) + 0.2
  const curve: [number, number][] = []
  for (let x = 1.01; x <= maxOdds; x += 0.05) {
    curve.push([Number(x.toFixed(2)), 100 / x])
  }
  return {
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(50, 50, 50, 0.9)',
      borderColor: '#409EFF',
      textStyle: { color: '#fff' },
      formatter: (params: any) => {
        if (params.seriesName === '盈亏平衡线') {
          return `赔率 ${params.value[0]}<br/>盈亏平衡胜率 ${params.value[1].toFixed(1)}%`
        }
        const p = params.data.point as OddsPoint
        return `${p.label}<br/>赔率：${p.odds}<br/>结果：${p.result}（${p.winRateActual}%）<br/>投注：¥${p.betAmount.toLocaleString()}<br/>盈亏：${p.profit > 0 ? '+' : ''}¥${p.profit.toLocaleString()}`
      }
    },
    legend: {
      data: ['盈亏平衡线'],
      bottom: 4,
      textStyle: { color: '#606266' }
    },
    grid: { left: '3%', right: '4%', bottom: '14%', top: '12%', containLabel: true },
    xAxis: {
      type: 'value',
      name: '赔率',
      min: 1,
      max: Number(maxOdds.toFixed(1)),
      nameTextStyle: { color: '#909399' },
      axisLabel: { color: '#909399' },
      splitLine: { lineStyle: { color: '#F2F6FC' } }
    },
    yAxis: {
      type: 'value',
      name: '实际胜率(%)',
      min: 0,
      max: 100,
      nameTextStyle: { color: '#909399' },
      axisLabel: { color: '#909399', formatter: '{value}%' },
      splitLine: { lineStyle: { color: '#F2F6FC' } }
    },
    series: [
      {
        name: '单笔投注',
        type: 'scatter',
        data: points.value.map(p => ({
          value: [p.odds, p.winRateActual, p.betAmount],
          itemStyle: { color: p.profit > 0 ? '#f56c6c' : p.profit < 0 ? '#67c23a' : '#909399', opacity: 0.85 },
          point: p
        })),
        symbolSize: (val: number[]) => Math.min(36, Math.max(10, 10 + Math.sqrt(Math.abs(val[2] || 0)) / 3))
      },
      {
        name: '盈亏平衡线',
        type: 'line',
        data: curve,
        showSymbol: false,
        smooth: true,
        lineStyle: { color: '#409EFF', width: 2, type: 'dashed' },
        itemStyle: { color: '#409EFF' }
      }
    ]
  }
})

const loadData = async () => {
  loading.value = true
  try {
    allRecords.value = await fetchAllBetRecords()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '赔率画像数据加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.odds-profile-page {
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 16px;
}

.page-header h2 {
  margin: 0;
  color: #303133;
}

.header-subtitle {
  margin: 6px 0 0;
  font-size: 13px;
  color: #909399;
}

.disclaimer {
  margin-bottom: 16px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.summary-card {
  border-radius: 8px;
}

.summary-label {
  font-size: 13px;
  color: #909399;
}

.summary-value {
  font-size: 24px;
  font-weight: 700;
  color: #303133;
  margin-top: 6px;
}

.summary-value.text-red-500 {
  color: #f56565;
}

.summary-value.text-green-500 {
  color: #48bb78;
}

.chart-card,
.table-card,
.insight-card {
  border-radius: 8px;
  margin-bottom: 16px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.card-tip {
  font-size: 12px;
  color: #909399;
}

.chart-container {
  position: relative;
  height: 320px;
}

.chart-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #909399;
}

.text-red-500 {
  color: #f56565;
}

.text-green-500 {
  color: #48bb78;
}

.insight-list {
  margin: 0;
  padding-left: 20px;
  color: #606266;
  line-height: 1.9;
  font-size: 14px;
}
</style>
