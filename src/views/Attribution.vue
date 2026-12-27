<template>
  <div class="attribution-page">
    <div class="page-header">
      <div>
        <h2>跟单归因 · 推荐人排行榜</h2>
        <p class="header-subtitle">按推荐人统计真实胜率与连红/连黑，归因跟单与自选盈亏，识别改选项与漏跟</p>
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
      title="推荐人模拟收益按「每场固定跟 100 元，成功 +100 / 失败 −100」估算；实际投注盈亏按净赢利口径统计。跟单匹配依据「推荐日期 + 对阵」与投注理由「跟单」。"
      class="disclaimer"
    />

    <el-card v-if="data?.insights.length" class="insight-card">
      <template #header><span>跟单洞察</span></template>
      <ul class="insight-list">
        <li v-for="(item, index) in data.insights" :key="index">{{ item }}</li>
      </ul>
    </el-card>

    <el-card class="table-card">
      <template #header>
        <div class="card-header">
          <span>推荐人排行榜</span>
          <span class="card-tip">按已判定场次的胜率排序；近 30 天趋势为模拟累计收益</span>
        </div>
      </template>
      <el-table :data="data?.rankings || []" border :loading="loading" style="width: 100%">
        <el-table-column label="排名" width="70" align="center">
          <template #default="{ $index }">
            <span class="rank-num" :class="`rank-${$index + 1}`">{{ $index + 1 }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="recommender" label="推荐人" min-width="140">
          <template #default="{ row }">
            <span class="recommender-name">{{ row.recommender }}</span>
            <el-tag v-if="row.sampleInsufficient" size="small" type="info" class="ml-8">样本不足</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="total" label="推荐场次" width="100" sortable />
        <el-table-column prop="winRate" label="胜率" width="100" sortable>
          <template #default="{ row }">{{ row.winRate.toFixed(1) }}%</template>
        </el-table-column>
        <el-table-column label="最长连红 / 连黑" width="150">
          <template #default="{ row }">
            <span class="text-red-500">{{ row.maxRedStreak }}</span>
            <span class="sep">/</span>
            <span class="text-green-500">{{ row.maxBlackStreak }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="profit" label="模拟累计收益" width="140" sortable>
          <template #default="{ row }">
            <span :class="row.profit > 0 ? 'text-red-500' : row.profit < 0 ? 'text-green-500' : ''">
              {{ row.profit >= 0 ? '+' : '' }}¥{{ row.profit.toLocaleString() }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="roi" label="模拟 ROI" width="110" sortable>
          <template #default="{ row }">
            <span :class="row.roi > 0 ? 'text-red-500' : row.roi < 0 ? 'text-green-500' : ''">
              {{ row.roi >= 0 ? '+' : '' }}{{ row.roi.toFixed(1) }}%
            </span>
          </template>
        </el-table-column>
        <el-table-column label="近 30 天趋势" width="150">
          <template #default="{ row }">
            <div v-html="sparkline(row.trend.map(p => p.value))" class="sparkline"></div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <div class="charts-grid">
      <el-card class="chart-card">
        <template #header>
          <div class="card-header">
            <span>收益归因</span>
            <span class="card-tip">总盈亏 = 跟单盈亏 + 自选盈亏</span>
          </div>
        </template>
        <div class="attribution-summary">
          <div class="attr-item">
            <div class="attr-label">总净收益</div>
            <div class="attr-value" :class="totalProfitClass">{{ signed(data?.attribution.totalProfit || 0) }}</div>
          </div>
          <div class="attr-item">
            <div class="attr-label">跟单盈亏</div>
            <div class="attr-value" :class="followProfitClass">{{ signed(data?.attribution.followProfit || 0) }}</div>
          </div>
          <div class="attr-item">
            <div class="attr-label">自选盈亏</div>
            <div class="attr-value" :class="selfProfitClass">{{ signed(data?.attribution.selfProfit || 0) }}</div>
          </div>
        </div>
        <div class="chart-box">
          <v-chart v-if="attributionChart.series[0].data.length" :option="attributionChart" autoresize />
          <div v-else class="chart-empty">暂无已结算的投注记录</div>
        </div>
      </el-card>

      <el-card class="chart-card">
        <template #header>
          <div class="card-header">
            <span>「只跟某人」回测曲线</span>
            <span class="card-tip">对比各推荐人固定跟注与实际投注的累计收益</span>
          </div>
        </template>
        <div class="chart-box">
          <v-chart v-if="data?.backtest.dates.length" :option="backtestChart" autoresize />
          <div v-else class="chart-empty">暂无推荐记录</div>
        </div>
      </el-card>
    </div>

    <el-card class="table-card">
      <template #header>
        <div class="card-header">
          <span>跟单偏差分析</span>
          <span class="card-tip">推荐成功却亏损、方向偏离、推荐成功却漏跟的场次</span>
        </div>
      </template>
      <el-table :data="data?.deviations || []" border :loading="loading" style="width: 100%">
        <el-table-column prop="date" label="日期" width="115" />
        <el-table-column prop="matchDesc" label="比赛" min-width="170" />
        <el-table-column prop="recommender" label="推荐人" width="120" />
        <el-table-column prop="recommendation" label="推荐选项" width="110" />
        <el-table-column prop="recommendResult" label="推荐结果" width="100">
          <template #default="{ row }">
            <el-tag :type="row.recommendResult === '成功' ? 'danger' : row.recommendResult === '失败' ? 'success' : 'info'" size="small">
              {{ row.recommendResult }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="betOption" label="实际投注" width="110">
          <template #default="{ row }">{{ row.betOption || '未跟单' }}</template>
        </el-table-column>
        <el-table-column prop="betAmount" label="投注额" width="100">
          <template #default="{ row }">¥{{ row.betAmount.toLocaleString() }}</template>
        </el-table-column>
        <el-table-column prop="profit" label="实际盈亏" width="110">
          <template #default="{ row }">
            <span :class="{ 'text-red-500': row.profit > 0, 'text-green-500': row.profit < 0 }">
              {{ row.profit >= 0 ? '+' : '' }}¥{{ row.profit.toLocaleString() }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="type" label="偏差类型" width="140">
          <template #default="{ row }">
            <el-tag size="small" :type="row.type === '漏跟' ? 'warning' : row.type === '方向偏离' ? 'danger' : 'info'">
              {{ row.type }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="说明" min-width="220" />
      </el-table>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart, BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { fetchRecommendStats } from '@/utils/statistics'
import type { RecommendStatistics } from '@/types'

use([CanvasRenderer, LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent])

const SERIES_COLORS = ['#f56c6c', '#409EFF', '#e6a23c', '#9b59b6', '#67c23a', '#1abc9c']

const data = ref<RecommendStatistics | null>(null)
const loading = ref(false)

const signed = (value: number) => `${value >= 0 ? '+' : ''}¥${value.toLocaleString()}`
const totalProfitClass = computed(() => (data.value?.attribution.totalProfit || 0) > 0 ? 'text-red-500' : (data.value?.attribution.totalProfit || 0) < 0 ? 'text-green-500' : '')
const followProfitClass = computed(() => (data.value?.attribution.followProfit || 0) > 0 ? 'text-red-500' : (data.value?.attribution.followProfit || 0) < 0 ? 'text-green-500' : '')
const selfProfitClass = computed(() => (data.value?.attribution.selfProfit || 0) > 0 ? 'text-red-500' : (data.value?.attribution.selfProfit || 0) < 0 ? 'text-green-500' : '')

const sparkline = (values: number[]) => {
  if (!values.length) return ''
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => {
    const x = values.length > 1 ? (i / (values.length - 1)) * 100 : 0
    const y = 28 - ((v - min) / span) * 24
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
  const color = values[values.length - 1] >= 0 ? '#f56565' : '#48bb78'
  return `<svg viewBox="0 0 100 30" preserveAspectRatio="none" width="100" height="30"><polyline fill="none" stroke="${color}" stroke-width="2" points="${pts}"/></svg>`
}

const attributionChart = computed(() => {
  const groups = data.value?.attribution.byRecommender || []
  const labels = [...groups.map(g => g.recommender), '自选']
  const values = [...groups.map(g => g.netProfit), data.value?.attribution.selfProfit || 0]
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any[]) => `${params[0].name}<br/>净收益：${signed(Number(params[0].value))}`
    },
    grid: { left: 110, right: 24, top: 12, bottom: 24 },
    xAxis: { type: 'value', name: '净收益(元)', axisLabel: { color: '#909399' }, splitLine: { lineStyle: { color: '#F2F6FC' } } },
    yAxis: { type: 'category', data: labels, axisLabel: { color: '#606266' } },
    series: [{
      type: 'bar',
      barWidth: 18,
      data: values.map(v => ({ value: v, itemStyle: { color: v >= 0 ? '#f56c6c' : '#67c23a', borderRadius: 3 } }))
    }]
  }
})

const backtestChart = computed(() => ({
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(50, 50, 50, 0.9)',
    textStyle: { color: '#fff' },
    formatter: (params: any[]) => params.map(p => `${p.seriesName}：${signed(Number(p.value))}`).join('<br/>')
  },
  legend: { type: 'scroll', bottom: 0, textStyle: { color: '#606266' } },
  grid: { left: '3%', right: '4%', bottom: '14%', top: '10%', containLabel: true },
  xAxis: {
    type: 'category',
    data: data.value?.backtest.dates || [],
    axisLabel: { color: '#909399', formatter: (v: string) => v.slice(5) }
  },
  yAxis: {
    type: 'value',
    name: '累计收益(元)',
    nameTextStyle: { color: '#909399' },
    axisLabel: { color: '#909399' },
    splitLine: { lineStyle: { color: '#F2F6FC' } }
  },
  series: (data.value?.backtest.series || []).map((s, i) => ({
    name: s.name,
    type: 'line',
    data: s.data,
    showSymbol: false,
    smooth: true,
    lineStyle: { width: s.name === '实际投注净收益' ? 3 : 2, type: s.name === '实际投注净收益' ? 'solid' : 'dashed' },
    itemStyle: { color: s.name === '实际投注净收益' ? '#303133' : SERIES_COLORS[i % SERIES_COLORS.length] }
  }))
}))

const loadData = async () => {
  loading.value = true
  try {
    data.value = await fetchRecommendStats()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '跟单归因数据加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.attribution-page {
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

.insight-card,
.table-card,
.chart-card {
  border-radius: 8px;
  margin-bottom: 16px;
}

.insight-list {
  margin: 0;
  padding-left: 20px;
  color: #606266;
  line-height: 1.9;
  font-size: 14px;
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

.rank-num {
  display: inline-flex;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  color: #606266;
  background: #f0f2f5;
}

.rank-num.rank-1 { background: #fdf6ec; color: #e6a23c; }
.rank-num.rank-2 { background: #f4f4f5; color: #909399; }
.rank-num.rank-3 { background: #fef0f0; color: #d48a5c; }

.recommender-name {
  font-weight: 600;
}

.ml-8 {
  margin-left: 8px;
}

.sep {
  margin: 0 6px;
  color: #c0c4cc;
}

.sparkline {
  display: flex;
  align-items: center;
  height: 30px;
}

.charts-grid {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 16px;
}

.attribution-summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-bottom: 12px;
}

.attr-item {
  border: 1px solid #ebeef5;
  border-radius: 6px;
  padding: 10px;
  background: #fafafa;
}

.attr-label {
  font-size: 12px;
  color: #909399;
}

.attr-value {
  font-size: 18px;
  font-weight: 700;
  margin-top: 4px;
}

.chart-box {
  position: relative;
  height: 260px;
}

.chart-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #909399;
}

.text-red-500 { color: #f56565; }
.text-green-500 { color: #48bb78; }

@media (max-width: 960px) {
  .charts-grid { grid-template-columns: 1fr; }
}
</style>
