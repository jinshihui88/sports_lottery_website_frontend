<template>
  <div class="settle-page">
    <div class="page-header">
      <div>
        <h2>一键结算工作台</h2>
        <p class="header-subtitle">待开奖记录按日期分组，选择结果或填写比分后自动计算净赢利，支持批量确认</p>
      </div>
      <div class="header-actions">
        <el-tag type="warning" effect="dark" size="large">待结算 {{ rows.length }} 单</el-tag>
        <el-button :loading="loading" @click="loadData">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </div>
    </div>

    <el-alert
      type="info"
      :closable="false"
      show-icon
      title="中奖净赢利按「投注金额 ×（赔率 − 1）」自动计算并可手动调整；未中奖扣投注额，走水不计盈亏。比分仅作留档与结果建议。"
      class="disclaimer"
    />

    <div v-if="loading" class="loading-box">
      <el-skeleton :rows="4" animated />
    </div>

    <el-empty v-else-if="rows.length === 0" description="暂无待结算记录，所有投注都已结算" :image-size="110">
      <el-button type="primary" @click="$router.push('/records')">去录入投注</el-button>
    </el-empty>

    <template v-else>
      <div class="toolbar">
        <el-button size="small" @click="fillAll(2)">全部设为未中奖</el-button>
        <el-button size="small" @click="fillAll(3)">全部设为走水</el-button>
        <el-button size="small" @click="clearAll">清空选择</el-button>
        <span class="toolbar-summary">
          已选 {{ selectedCount }} / {{ rows.length }} 单 · 预计盈亏
          <b :class="expectedProfit > 0 ? 'text-red-500' : expectedProfit < 0 ? 'text-green-500' : ''">
            {{ expectedProfit >= 0 ? '+' : '' }}¥{{ expectedProfit.toLocaleString() }}
          </b>
        </span>
        <el-button type="primary" :loading="submitting" @click="submit">
          <el-icon><Check /></el-icon>
          批量结算（{{ rows.length }} 单）
        </el-button>
      </div>

      <el-card v-for="group in groupedRows" :key="group.date" class="date-card">
        <template #header>
          <div class="card-header">
            <span>{{ group.date }} · {{ group.rows.length }} 单</span>
            <el-button size="small" link type="primary" @click="fillGroup(group.rows, 2)">本组未中奖</el-button>
          </div>
        </template>

        <el-table :data="group.rows" border style="width: 100%">
          <el-table-column label="联赛 / 对阵" min-width="200">
            <template #default="{ row }">
              <div class="match-league">{{ row.league }}</div>
              <div class="match-teams">{{ row.homeTeam }} vs {{ row.awayTeam }}</div>
            </template>
          </el-table-column>
          <el-table-column label="玩法 / 选项" min-width="150">
            <template #default="{ row }">{{ row.betType }} · {{ row.betOption }}</template>
          </el-table-column>
          <el-table-column label="投注额" width="110" align="right">
            <template #default="{ row }">¥{{ row.betAmount.toLocaleString() }}</template>
          </el-table-column>
          <el-table-column label="赔率" width="80" align="center">
            <template #default="{ row }">{{ row.odds }}</template>
          </el-table-column>
          <el-table-column label="比分（选填）" width="150">
            <template #default="{ row }">
              <div class="score-inputs">
                <el-input-number v-model="row.homeScore" :min="0" :max="99" :controls="false" size="small" placeholder="主" @change="onScoreChange(row)" />
                <span>:</span>
                <el-input-number v-model="row.awayScore" :min="0" :max="99" :controls="false" size="small" placeholder="客" @change="onScoreChange(row)" />
              </div>
            </template>
          </el-table-column>
          <el-table-column label="结算结果" width="140">
            <template #default="{ row }">
              <el-select v-model="row.result" size="small" placeholder="请选择" style="width: 100%" @change="onResultChange(row)">
                <el-option label="中奖" :value="1" />
                <el-option label="未中奖" :value="2" />
                <el-option label="走水" :value="3" />
              </el-select>
              <div v-if="row.suggestedResult" class="suggest-tip">比分建议：{{ row.suggestedResult }}</div>
            </template>
          </el-table-column>
          <el-table-column label="中奖净赢利" width="140">
            <template #default="{ row }">
              <el-input-number
                v-if="row.result === 1"
                v-model="row.winAmount"
                :min="0"
                :precision="2"
                :controls="false"
                size="small"
                style="width: 100%"
              />
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
          <el-table-column label="预计盈亏" width="120" align="right">
            <template #default="{ row }">
              <span v-if="row.result" :class="rowProfit(row) > 0 ? 'text-red-500' : rowProfit(row) < 0 ? 'text-green-500' : ''">
                {{ rowProfit(row) >= 0 ? '+' : '' }}¥{{ rowProfit(row).toLocaleString() }}
              </span>
              <span v-else class="muted">待选</span>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Check, Refresh } from '@element-plus/icons-vue'
import { fetchPendingRecords, settleRecords } from '@/utils/statistics'
import type { BetRecord, SettleRequest } from '@/types'

interface SettleRow {
  id: number
  date: string
  league: string
  homeTeam: string
  awayTeam: string
  betType: string
  betOption: string
  betAmount: number
  odds: number
  result: 1 | 2 | 3 | null
  winAmount: number
  homeScore: number | null
  awayScore: number | null
  suggestedResult: string
}

const rows = ref<SettleRow[]>([])
const loading = ref(false)
const submitting = ref(false)

const groupedRows = computed(() => {
  const map = new Map<string, SettleRow[]>()
  rows.value.forEach(row => {
    if (!map.has(row.date)) map.set(row.date, [])
    map.get(row.date)!.push(row)
  })
  return [...map.entries()].map(([date, list]) => ({ date, rows: list }))
})

const selectedCount = computed(() => rows.value.filter(r => r.result !== null).length)
const expectedProfit = computed(() => rows.value.reduce((sum, r) => sum + rowProfit(r), 0))

const autoWinAmount = (row: SettleRow) => Math.round(row.betAmount * (row.odds - 1) * 100) / 100
const rowProfit = (row: SettleRow) => {
  if (row.result === 1) return Number(row.winAmount || 0)
  if (row.result === 2) return -row.betAmount
  return 0
}

const onResultChange = (row: SettleRow) => {
  row.winAmount = row.result === 1 ? autoWinAmount(row) : 0
}

const onScoreChange = (row: SettleRow) => {
  if (row.homeScore === null || row.homeScore === undefined || row.awayScore === null || row.awayScore === undefined) {
    row.suggestedResult = ''
    return
  }
  const opt = (row.betOption || '').replace(/\s+/g, '')
  const home = Number(row.homeScore)
  const away = Number(row.awayScore)
  if (/主胜|^(胜)$/.test(opt)) row.suggestedResult = home > away ? '中奖' : '未中奖'
  else if (/主负|^(负)$/.test(opt)) row.suggestedResult = home < away ? '中奖' : '未中奖'
  else if (/平局|^(平)$/.test(opt)) row.suggestedResult = home === away ? '中奖' : '未中奖'
  else row.suggestedResult = ''
}

const fillGroup = (list: SettleRow[], result: 1 | 2 | 3) => {
  list.forEach(row => {
    row.result = result
    row.winAmount = result === 1 ? autoWinAmount(row) : 0
  })
}

const fillAll = (result: 1 | 2 | 3) => fillGroup(rows.value, result)
const clearAll = () => rows.value.forEach(row => {
  row.result = null
  row.winAmount = 0
})

const toRow = (r: BetRecord): SettleRow => ({
  id: r.id,
  date: r.date,
  league: r.league,
  homeTeam: r.homeTeam,
  awayTeam: r.awayTeam,
  betType: r.betType,
  betOption: r.betOption,
  betAmount: r.betAmount,
  odds: r.odds,
  result: null,
  winAmount: 0,
  homeScore: r.homeScore ?? null,
  awayScore: r.awayScore ?? null,
  suggestedResult: ''
})

const loadData = async () => {
  loading.value = true
  try {
    rows.value = (await fetchPendingRecords()).map(toRow)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '待结算记录加载失败')
  } finally {
    loading.value = false
  }
}

const submit = async () => {
  const unselected = rows.value.filter(r => r.result === null)
  if (unselected.length > 0) {
    ElMessage.warning(`还有 ${unselected.length} 单未选择结算结果`)
    return
  }
  submitting.value = true
  try {
    const requests: SettleRequest[] = rows.value.map(r => ({
      id: r.id,
      result: r.result as 1 | 2 | 3,
      winAmount: r.result === 1 ? Number(r.winAmount || 0) : 0,
      homeScore: r.homeScore,
      awayScore: r.awayScore
    }))
    await settleRecords(requests)
    ElMessage.success(`成功结算 ${requests.length} 单`)
    await loadData()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '结算失败')
  } finally {
    submitting.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.settle-page {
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

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.disclaimer {
  margin-bottom: 16px;
}

.loading-box {
  padding: 20px;
  background: #fff;
  border-radius: 8px;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 12px 16px;
  margin-bottom: 16px;
}

.toolbar-summary {
  margin-left: auto;
  font-size: 13px;
  color: #606266;
}

.date-card {
  border-radius: 8px;
  margin-bottom: 16px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
}

.match-league {
  font-size: 12px;
  color: #909399;
}

.match-teams {
  font-weight: 600;
  color: #303133;
}

.score-inputs {
  display: flex;
  align-items: center;
  gap: 4px;
}

.score-inputs :deep(.el-input-number) {
  width: 54px;
}

.suggest-tip {
  font-size: 11px;
  color: #e6a23c;
  margin-top: 2px;
}

.muted {
  color: #c0c4cc;
}

.text-red-500 { color: #f56565; }
.text-green-500 { color: #48bb78; }
</style>
