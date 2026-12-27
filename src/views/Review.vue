<template>
  <div class="review-page">
    <div class="page-header">
      <div class="header-title">
        <h2>纪律复盘</h2>
        <p class="header-subtitle">
          记录每笔投注的理由、信心与计划性，自动生成纪律评分与复盘洞察
        </p>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="$router.push('/records')">
          <el-icon><Plus /></el-icon>
          添加记录
        </el-button>
        <el-button :loading="loading" @click="loadStats">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </div>
    </div>

    <el-alert
      v-if="loaded && stats.totalBets > 0 && stats.filledCount < stats.totalBets"
      type="warning"
      :closable="false"
      show-icon
      class="fill-alert"
    >
      <template #title>
        <span>
          已填写复盘信息 {{ stats.filledCount }} / {{ stats.totalBets }} 条（{{ stats.fillRate.toFixed(0) }}%），补全「投注理由 / 信心等级 / 是否计划内」后评分与洞察会更准确。
        </span>
        <el-button link type="primary" size="small" @click="$router.push('/records')">去补录</el-button>
      </template>
    </el-alert>

    <div v-loading="loading" class="review-body">
      <template v-if="loaded && stats.totalBets > 0">
        <!-- 评分 + 五维 -->
        <div class="review-top">
          <el-card class="score-card">
            <div class="score-body">
              <div class="score-ring" :style="ringStyle">
                <div class="score-ring-inner">
                  <span class="score-num" :style="{ color: scoreColor }">{{ stats.disciplineScore }}</span>
                  <span class="score-unit">/ 100</span>
                </div>
              </div>
              <div class="score-level" :style="{ color: scoreColor }">{{ scoreLevel.label }}</div>
              <div class="score-desc">{{ scoreLevel.desc }}</div>
              <div class="score-meta">
                <div class="meta-item">
                  <span class="meta-value">{{ stats.totalBets }}</span>
                  <span class="meta-label">投注总笔数</span>
                </div>
                <div class="meta-divider" />
                <div class="meta-item">
                  <span class="meta-value">{{ stats.filledCount }}</span>
                  <span class="meta-label">已填复盘信息</span>
                </div>
              </div>
            </div>
          </el-card>

          <el-card class="radar-card">
            <template #header>
              <div class="card-header">
                <span class="card-title">五维纪律画像</span>
                <span class="card-tip">各维度满分 100 分</span>
              </div>
            </template>
            <div v-if="stats.dimensions.length" class="radar-layout">
              <div class="radar-chart">
                <v-chart :option="radarOption" autoresize />
              </div>
              <div class="dimension-list">
                <div v-for="dim in stats.dimensions" :key="dim.key" class="dimension-item">
                  <div class="dimension-head">
                    <span class="dimension-name">{{ dim.name }}</span>
                    <span class="dimension-score" :style="{ color: scoreColorOf(dim.score) }">{{ dim.score }} 分</span>
                  </div>
                  <el-progress
                    :percentage="dim.score"
                    :stroke-width="6"
                    :show-text="false"
                    :color="scoreColorOf(dim.score)"
                  />
                  <div class="dimension-desc">{{ dim.description }}</div>
                </div>
              </div>
            </div>
            <el-empty v-else description="暂无维度评分数据" :image-size="80" />
          </el-card>
        </div>

        <!-- 复盘洞察 -->
        <el-card class="insight-card">
          <template #header>
            <div class="card-header">
              <span class="card-title">
                <el-icon><Opportunity /></el-icon>
                复盘洞察
              </span>
              <span class="card-tip">根据你的投注记录自动生成</span>
            </div>
          </template>
          <div v-if="stats.insights.length" class="insight-list">
            <div v-for="(text, index) in stats.insights" :key="index" class="insight-item">
              <span class="insight-index">{{ index + 1 }}</span>
              <span class="insight-text">{{ text }}</span>
            </div>
          </div>
          <el-empty v-else description="继续记录更多投注，这里会自动生成复盘洞察" :image-size="80" />
        </el-card>

        <!-- 分组统计 -->
        <div class="group-grid">
          <el-card class="group-card">
            <template #header>
              <div class="card-header">
                <span class="card-title">按投注理由</span>
                <span class="card-tip">哪种出手依据更靠谱</span>
              </div>
            </template>
            <el-table
              :data="stats.reasonStats"
              border
              stripe
              size="small"
              style="width: 100%"
              empty-text="暂无理由数据，录入投注时填写「投注理由」即可生成分组统计"
            >
              <el-table-column prop="label" label="投注理由" width="96" />
              <el-table-column prop="betCount" label="笔数" width="64" align="center" />
              <el-table-column label="胜率" width="84" align="center">
                <template #default="{ row }">{{ row.winRate.toFixed(1) }}%</template>
              </el-table-column>
              <el-table-column label="投注额" align="right">
                <template #default="{ row }">¥{{ row.totalAmount.toLocaleString() }}</template>
              </el-table-column>
              <el-table-column label="净收益" align="right">
                <template #default="{ row }">
                  <span
                    :class="row.netProfit > 0 ? 'text-red-500' : row.netProfit < 0 ? 'text-green-500' : ''"
                  >
                    {{ formatSignedMoney(row.netProfit) }}
                  </span>
                </template>
              </el-table-column>
            </el-table>
          </el-card>

          <el-card class="group-card">
            <template #header>
              <div class="card-header">
                <span class="card-title">按信心等级</span>
                <span class="card-tip">信心与胜率是否匹配</span>
              </div>
            </template>
            <el-table
              :data="stats.confidenceStats"
              border
              stripe
              size="small"
              style="width: 100%"
              empty-text="暂无信心数据，录入投注时填写「信心等级」即可生成分组统计"
            >
              <el-table-column prop="label" label="信心等级" width="96" />
              <el-table-column prop="betCount" label="笔数" width="64" align="center" />
              <el-table-column label="胜率" width="84" align="center">
                <template #default="{ row }">{{ row.winRate.toFixed(1) }}%</template>
              </el-table-column>
              <el-table-column label="投注额" align="right">
                <template #default="{ row }">¥{{ row.totalAmount.toLocaleString() }}</template>
              </el-table-column>
              <el-table-column label="净收益" align="right">
                <template #default="{ row }">
                  <span
                    :class="row.netProfit > 0 ? 'text-red-500' : row.netProfit < 0 ? 'text-green-500' : ''"
                  >
                    {{ formatSignedMoney(row.netProfit) }}
                  </span>
                </template>
              </el-table-column>
            </el-table>
          </el-card>
        </div>
      </template>

      <el-card v-else-if="loaded" class="empty-card">
        <el-empty description="暂无投注记录，先录入几笔带复盘信息的投注吧" :image-size="120">
          <el-button type="primary" @click="$router.push('/records')">去添加记录</el-button>
        </el-empty>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { RadarChart } from 'echarts/charts'
import { RadarComponent, TooltipComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { Plus, Refresh, Opportunity } from '@element-plus/icons-vue'
import { fetchDisciplineStats } from '@/utils/statistics'
import { formatSignedMoney } from '@/utils/format'
import type { DisciplineGroupStat, DisciplineStatistics } from '@/types'

use([CanvasRenderer, RadarChart, RadarComponent, TooltipComponent])

const createEmptyDiscipline = (): DisciplineStatistics => ({
  totalBets: 0,
  filledCount: 0,
  fillRate: 0,
  disciplineScore: 0,
  dimensions: [],
  insights: [],
  reasonStats: [],
  confidenceStats: []
})

const normalizeGroup = (item: DisciplineGroupStat): DisciplineGroupStat => ({
  label: item.label,
  betCount: Number(item.betCount || 0),
  winCount: Number(item.winCount || 0),
  winRate: Number(item.winRate || 0),
  totalAmount: Number(item.totalAmount || 0),
  netProfit: Number(item.netProfit || 0)
})

const stats = ref<DisciplineStatistics>(createEmptyDiscipline())
const loading = ref(false)
const loaded = ref(false)

const scoreColor = computed(() => scoreColorOf(stats.value.disciplineScore))

const ringStyle = computed(() => {
  const score = Math.min(100, Math.max(0, stats.value.disciplineScore))
  return {
    background: `conic-gradient(${scoreColor.value} 0 ${score}%, #edf0f5 ${score}% 100%)`
  }
})

const scoreLevel = computed(() => {
  const score = stats.value.disciplineScore
  if (score >= 85) return { label: '高度自律', desc: '出手有据、节奏稳定，继续保持' }
  if (score >= 70) return { label: '纪律良好', desc: '整体克制，个别环节还有优化空间' }
  if (score >= 50) return { label: '有待加强', desc: '存在追单或频率偏高等风险信号' }
  return { label: '需要警惕', desc: '纪律风险较高，建议对照下方洞察逐项改进' }
})

const radarOption = computed(() => ({
  tooltip: {
    trigger: 'item',
    backgroundColor: 'rgba(50, 50, 50, 0.85)',
    borderColor: '#409EFF',
    borderWidth: 1,
    textStyle: { color: '#fff' }
  },
  radar: {
    indicator: stats.value.dimensions.map(dim => ({
      name: `${dim.name}\n${dim.score} 分`,
      max: 100
    })),
    radius: '62%',
    center: ['50%', '54%'],
    splitNumber: 4,
    axisName: {
      color: '#606266',
      fontSize: 12,
      lineHeight: 16
    },
    splitArea: {
      areaStyle: {
        color: ['#fafbfc', '#ffffff']
      }
    },
    splitLine: {
      lineStyle: { color: '#e4e7ed' }
    },
    axisLine: {
      lineStyle: { color: '#e4e7ed' }
    }
  },
  series: [
    {
      type: 'radar',
      data: [
        {
          value: stats.value.dimensions.map(dim => dim.score),
          name: '纪律五维',
          symbolSize: 5,
          lineStyle: { color: '#409EFF', width: 2 },
          itemStyle: { color: '#409EFF' },
          areaStyle: { color: 'rgba(64, 158, 255, 0.25)' }
        }
      ]
    }
  ]
}))

const loadStats = async () => {
  loading.value = true
  try {
    const data = await fetchDisciplineStats()
    stats.value = {
      totalBets: Number(data.totalBets || 0),
      filledCount: Number(data.filledCount || 0),
      fillRate: Number(data.fillRate || 0),
      disciplineScore: Number(data.disciplineScore || 0),
      dimensions: (data.dimensions || []).map(dim => ({
        key: dim.key,
        name: dim.name,
        score: Number(dim.score || 0),
        description: dim.description || ''
      })),
      insights: data.insights || [],
      reasonStats: (data.reasonStats || []).map(normalizeGroup),
      confidenceStats: (data.confidenceStats || []).map(normalizeGroup)
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '纪律复盘数据加载失败')
  } finally {
    loading.value = false
    loaded.value = true
  }
}

function scoreColorOf(score: number) {
  if (score >= 80) return '#67c23a'
  if (score >= 60) return '#e6a23c'
  return '#f56c6c'
}

onMounted(() => {
  loadStats()
})
</script>

<style scoped>
.review-page {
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

.fill-alert {
  margin-bottom: 20px;
}

.fill-alert :deep(.el-alert__title) {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.review-body {
  min-height: 200px;
}

.review-top {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 20px;
  margin-bottom: 20px;
}

.score-card,
.radar-card,
.insight-card,
.group-card {
  border-radius: 8px;
}

.score-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 0 4px;
}

.score-ring {
  width: 156px;
  height: 156px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.score-ring-inner {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.score-num {
  font-size: 40px;
  font-weight: bold;
  line-height: 1;
}

.score-unit {
  margin-top: 4px;
  font-size: 12px;
  color: #909399;
}

.score-level {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 6px;
}

.score-desc {
  font-size: 13px;
  color: #909399;
  text-align: center;
  margin-bottom: 18px;
  padding: 0 12px;
}

.score-meta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  width: 100%;
  padding-top: 14px;
  border-top: 1px solid #f0f0f0;
}

.meta-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.meta-value {
  font-size: 20px;
  font-weight: 600;
  color: #303133;
}

.meta-label {
  font-size: 12px;
  color: #909399;
}

.meta-divider {
  width: 1px;
  height: 32px;
  background: #ebeef5;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: #303133;
}

.card-tip {
  font-size: 12px;
  color: #909399;
}

.radar-layout {
  display: flex;
  align-items: center;
  gap: 20px;
}

.radar-chart {
  flex: 0 0 46%;
  height: 300px;
}

.radar-chart :deep(.echarts) {
  width: 100%;
  height: 100%;
}

.dimension-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dimension-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.dimension-name {
  font-size: 14px;
  color: #303133;
  font-weight: 500;
}

.dimension-score {
  font-size: 13px;
  font-weight: 600;
}

.dimension-desc {
  margin-top: 4px;
  font-size: 12px;
  color: #909399;
}

.insight-card {
  margin-bottom: 20px;
}

.insight-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.insight-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  background: #f8f9fa;
  border-radius: 6px;
}

.insight-index {
  flex: 0 0 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  color: #409eff;
  background: #ecf5ff;
  border-radius: 50%;
  margin-top: 1px;
}

.insight-text {
  flex: 1;
  font-size: 14px;
  color: #606266;
  line-height: 1.6;
}

.group-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
  gap: 20px;
}

.empty-card {
  border-radius: 8px;
}

.text-red-500 {
  color: #f56565;
}

.text-green-500 {
  color: #48bb78;
}

@media (max-width: 900px) {
  .review-top {
    grid-template-columns: 1fr;
  }

  .radar-layout {
    flex-direction: column;
  }

  .radar-chart {
    flex: none;
    width: 100%;
    height: 280px;
  }
}
</style>
