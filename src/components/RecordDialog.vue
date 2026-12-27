<template>
  <el-dialog
    v-model="visible"
    :title="record ? '编辑记录' : '添加记录'"
    width="600px"
    @close="handleClose"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-width="100px"
    >
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="日期" prop="date">
            <el-date-picker
              v-model="form.date"
              type="date"
              placeholder="选择日期"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="运动类型" prop="sportType">
            <el-select v-model="form.sportType" placeholder="请选择" style="width: 100%">
              <el-option label="足球" value="足球" />
              <el-option label="篮球" value="篮球" />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="联赛" prop="league">
        <el-input v-model="form.league" placeholder="请输入联赛名称" />
      </el-form-item>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="主队" prop="homeTeam">
            <el-input v-model="form.homeTeam" placeholder="请输入主队名称" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="客队" prop="awayTeam">
            <el-input v-model="form.awayTeam" placeholder="请输入客队名称" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="投注类型" prop="betType">
            <el-select v-model="form.betType" placeholder="请选择" style="width: 100%">
              <el-option label="胜平负" value="胜平负" />
              <el-option label="让球" value="让球" />
              <el-option label="大小球" value="大小球" />
              <el-option label="比分" value="比分" />
              <el-option label="总进球" value="总进球" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="投注内容" prop="betOption">
            <el-input v-model="form.betOption" placeholder="如：主胜、大球等" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="投注金额" prop="betAmount">
            <el-input-number
              v-model="form.betAmount"
              :min="1"
              :precision="2"
              placeholder="请输入投注金额"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="赔率" prop="odds">
            <el-input-number
              v-model="form.odds"
              :min="1"
              :precision="2"
              placeholder="请输入赔率"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <!-- 资金守卫实时预检 -->
      <div v-if="riskStats" class="risk-check" :class="`risk-${riskStatus}`">
        <div class="risk-check-head">
          <span class="risk-check-title">
            <el-icon><WarningFilled /></el-icon>
            资金守卫预检
          </span>
          <el-tag size="small" :type="riskStatus === 'danger' ? 'danger' : riskStatus === 'warning' ? 'warning' : 'success'">
            {{ riskStatusText }}
          </el-tag>
        </div>
        <div class="risk-check-body">
          <div class="risk-line">
            <span>本注占本金 <b>{{ betRatioPct.toFixed(1) }}%</b>（单注上限 {{ riskStats.maxSingleBetPct }}% / ¥{{ riskStats.maxSingleBetAmount.toLocaleString() }}）</span>
          </div>
          <el-progress
            :percentage="riskProgressPct"
            :stroke-width="8"
            :show-text="false"
            :color="riskStatus === 'danger' ? '#f56c6c' : riskStatus === 'warning' ? '#e6a23c' : '#67c23a'"
          />
          <div class="risk-meta">
            <span>今日已亏 ¥{{ riskStats.todayLoss.toLocaleString() }}，距日止损 ¥{{ riskStats.todayStopRemaining.toLocaleString() }}</span>
            <span>本周已亏 ¥{{ riskStats.weekLoss.toLocaleString() }}，距周止损 ¥{{ riskStats.weekStopRemaining.toLocaleString() }}</span>
          </div>
          <div v-if="riskStats.cooldownTriggered" class="risk-alert">
            已连亏 {{ riskStats.currentLoseStreak }} 笔，触发冷静期（阈值 {{ riskStats.cooldownLosses }} 笔）
          </div>
          <div v-else-if="riskStats.dailyStopTriggered || riskStats.weeklyStopTriggered" class="risk-alert">
            已触发止损线，提交前需二次确认
          </div>
        </div>
      </div>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="投注结果" prop="result">
            <el-select v-model="form.result" placeholder="请选择" style="width: 100%" @change="handleResultChange">
              <el-option label="中奖" value="中奖" />
              <el-option label="未中奖" value="未中奖" />
              <el-option label="待开奖（稍后结算）" value="待开奖" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="中奖金额" prop="actualWinning" v-if="form.result === '中奖'">
            <el-input-number
              v-model="form.actualWinning"
              :min="0"
              :precision="2"
              placeholder="请输入中奖金额"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-divider content-position="left">复盘信息（选填，用于纪律复盘）</el-divider>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="投注理由" prop="reasonType">
            <el-select v-model="form.reasonType" placeholder="这笔为什么出手" clearable style="width: 100%">
              <el-option label="情报" value="情报" />
              <el-option label="模型" value="模型" />
              <el-option label="跟单" value="跟单" />
              <el-option label="感觉" value="感觉" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="是否计划内" prop="isPlanned">
            <el-select v-model="form.isPlanned" placeholder="是否按计划出手" clearable style="width: 100%">
              <el-option label="计划内" :value="true" />
              <el-option label="计划外" :value="false" />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="信心等级" prop="confidence">
        <el-rate
          v-model="form.confidence"
          :max="5"
          clearable
          show-text
          :texts="['很低', '较低', '一般', '较高', '很高']"
        />
      </el-form-item>

      <el-divider content-position="left">价值判断（选填，仅作记录辅助，不构成投注建议）</el-divider>

      <el-form-item label="自估胜率">
        <el-input-number
          v-model="estimatedWinRate"
          :min="0"
          :max="100"
          :precision="1"
          placeholder="输入你对本注的胜率估计（%）"
          style="width: 240px"
        />
        <span class="form-tip">结合赔率自动计算盈亏平衡胜率、EV 与凯利建议仓位</span>
      </el-form-item>

      <div v-if="valueEstimate" class="value-grid">
        <div class="value-item">
          <div class="value-label">盈亏平衡胜率</div>
          <div class="value-num">{{ valueEstimate.breakEvenWinRate.toFixed(1) }}%</div>
        </div>
        <div class="value-item">
          <div class="value-label">期望收益 EV / 元</div>
          <div class="value-num" :class="evClass">{{ valueEstimate.evPerYuan >= 0 ? '+' : '' }}{{ valueEstimate.evPerYuan.toFixed(3) }}</div>
        </div>
        <div class="value-item">
          <div class="value-label">本注期望收益</div>
          <div class="value-num" :class="evClass">{{ valueEstimate.evAmount >= 0 ? '+' : '' }}¥{{ valueEstimate.evAmount.toFixed(2) }}</div>
        </div>
        <div class="value-item">
          <div class="value-label">凯利 / 半凯利建议</div>
          <div class="value-num" :class="evClass">
            {{ valueEstimate.kellyFraction > 0 ? `${(valueEstimate.kellyFraction * 100).toFixed(1)}% / ¥${valueEstimate.halfKellyAmount.toFixed(0)}` : '无正期望，不建议下注' }}
          </div>
        </div>
      </div>
      <div v-else class="value-hint">填写赔率（需大于 1）与自估胜率后自动计算</div>
    </el-form>

    <template #footer>
      <span class="dialog-footer">
        <el-button @click="handleClose">取消</el-button>
        <el-button type="primary" @click="handleConfirm" :loading="loading">
          确定
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, watch, computed } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import type { BetRecord, RiskStatistics } from '@/types'
import { calcValueEstimate } from '@/utils/format'
import { fetchRiskStats } from '@/utils/statistics'

interface Props {
  modelValue: boolean
  record?: BetRecord | null
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void
  (e: 'confirm', record: any): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const formRef = ref<FormInstance>()
const loading = ref(false)

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})

const form = reactive({
  date: '',
  sportType: '',
  league: '',
  homeTeam: '',
  awayTeam: '',
  betType: '',
  betOption: '',
  betAmount: 0,
  odds: 0,
  result: '',
  actualWinning: 0,
  reasonType: '',
  confidence: 0,
  isPlanned: undefined as boolean | undefined,
  riskOverride: false
})

const estimatedWinRate = ref<number | undefined>(undefined)
const riskStats = ref<RiskStatistics | null>(null)

const betRatioPct = computed(() => {
  if (!riskStats.value || riskStats.value.bankroll <= 0) return 0
  return (Number(form.betAmount || 0) / riskStats.value.bankroll) * 100
})

const riskOverLimit = computed(() => {
  if (!riskStats.value) return false
  return Number(form.betAmount || 0) > riskStats.value.maxSingleBetAmount
})

const riskProgressPct = computed(() => {
  if (!riskStats.value || riskStats.value.maxSingleBetPct <= 0) return 0
  return Math.min(100, (betRatioPct.value / riskStats.value.maxSingleBetPct) * 100)
})

const riskStatus = computed<'safe' | 'warning' | 'danger'>(() => {
  if (!riskStats.value) return 'safe'
  if (riskOverLimit.value || riskStats.value.dailyStopTriggered || riskStats.value.weeklyStopTriggered || riskStats.value.cooldownTriggered) return 'danger'
  if (riskProgressPct.value >= 80) return 'warning'
  return 'safe'
})

const riskStatusText = computed(() => {
  if (riskStatus.value === 'danger') return '已超限 / 触发风控'
  if (riskStatus.value === 'warning') return '接近上限，注意克制'
  return '在安全范围内'
})

const valueEstimate = computed(() => {
  if (estimatedWinRate.value === undefined || estimatedWinRate.value === null) return null
  return calcValueEstimate(Number(form.odds || 0), Number(estimatedWinRate.value), riskStats.value?.bankroll || 0, Number(form.betAmount || 0))
})

const evClass = computed(() => {
  if (!valueEstimate.value) return ''
  return valueEstimate.value.evPerYuan > 0 ? 'value-positive' : valueEstimate.value.evPerYuan < 0 ? 'value-negative' : ''
})

const loadRiskStats = async () => {
  try {
    riskStats.value = await fetchRiskStats()
  } catch {
    riskStats.value = null
  }
}

const rules: FormRules = {
  date: [{ required: true, message: '请选择日期', trigger: 'change' }],
  sportType: [{ required: true, message: '请选择运动类型', trigger: 'change' }],
  league: [{ required: true, message: '请输入联赛名称', trigger: 'blur' }],
  homeTeam: [{ required: true, message: '请输入主队名称', trigger: 'blur' }],
  awayTeam: [{ required: true, message: '请输入客队名称', trigger: 'blur' }],
  betType: [{ required: true, message: '请选择投注类型', trigger: 'change' }],
  betOption: [{ required: true, message: '请输入投注选项', trigger: 'blur' }],
  betAmount: [{ required: true, message: '请输入投注金额', trigger: 'blur' }],
  odds: [{ required: true, message: '请输入赔率', trigger: 'blur' }],
  result: [{ required: true, message: '请选择结果', trigger: 'change' }],
  actualWinning: [
    {
      validator: (_rule, value, callback) => {
        if (form.result === '中奖' && (!value || value <= 0)) {
          callback(new Error('中奖时请输入中奖金额'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ]
}

const handleResultChange = (value: string) => {
  if (value !== '中奖') {
    form.actualWinning = 0
  }
}

const resetForm = () => {
  Object.assign(form, {
    date: '',
    sportType: '',
    league: '',
    homeTeam: '',
    awayTeam: '',
    betType: '',
    betOption: '',
    betAmount: 0,
    odds: 0,
    result: '',
    actualWinning: 0,
    reasonType: '',
    confidence: 0,
    isPlanned: undefined as boolean | undefined,
    riskOverride: false
  })
  estimatedWinRate.value = undefined
}

const handleClose = () => {
  visible.value = false
  resetForm()
}

const handleConfirm = async () => {
  if (!formRef.value) return

  await formRef.value.validate(async (valid) => {
    if (!valid) return

    let riskOverride = false
    const risk = riskStats.value
    const needGuardConfirm = !props.record?.id && risk && (
      riskOverLimit.value || risk.dailyStopTriggered || risk.weeklyStopTriggered || risk.cooldownTriggered
    )
    if (needGuardConfirm && risk) {
      const reasons: string[] = []
      if (riskOverLimit.value) {
        reasons.push(`本注 ¥${Number(form.betAmount).toLocaleString()} 超过单注上限 ¥${risk.maxSingleBetAmount.toLocaleString()}（占本金 ${betRatioPct.value.toFixed(1)}%）`)
      }
      if (risk.dailyStopTriggered) reasons.push(`今日已亏 ¥${risk.todayLoss.toLocaleString()}，已达单日止损线`)
      if (risk.weeklyStopTriggered) reasons.push(`本周已亏 ¥${risk.weekLoss.toLocaleString()}，已达单周止损线`)
      if (risk.cooldownTriggered) reasons.push(`已连续亏损 ${risk.currentLoseStreak} 笔，处于冷静期`)
      try {
        await ElMessageBox.confirm(
          `${reasons.join('；')}。\n仍要记录将留下风控留痕，供后续复盘。确定继续吗？`,
          '资金守卫提醒',
          { confirmButtonText: '仍要记录', cancelButtonText: '取消并调整', type: 'warning' }
        )
        riskOverride = true
      } catch {
        return
      }
    }

    loading.value = true
    try {
      emit('confirm', {
        ...form,
        reasonType: form.reasonType || undefined,
        confidence: form.confidence || undefined,
        isPlanned: typeof form.isPlanned === 'boolean' ? form.isPlanned : undefined,
        riskOverride
      })
    } finally {
      loading.value = false
    }
  })
}

// 监听record变化，用于编辑模式
watch(() => props.record, (newRecord) => {
  if (newRecord) {
    Object.assign(form, {
      date: newRecord.date,
      sportType: newRecord.sportType,
      league: newRecord.league,
      homeTeam: newRecord.homeTeam,
      awayTeam: newRecord.awayTeam,
      betType: newRecord.betType,
      betOption: newRecord.betOption,
      betAmount: newRecord.betAmount,
      odds: newRecord.odds,
      result: newRecord.result,
      actualWinning: newRecord.actualWinning || 0,
      reasonType: newRecord.reasonType || '',
      confidence: newRecord.confidence || 0,
      isPlanned: newRecord.isPlanned,
      riskOverride: !!newRecord.riskOverride
    })
  } else {
    resetForm()
  }
}, { immediate: true })

watch(() => props.modelValue, (open) => {
  if (open) loadRiskStats()
}, { immediate: true })
</script>

<style scoped>
.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.risk-check {
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 18px;
  border: 1px solid #e4e7ed;
  background: #f5f7fa;
}

.risk-check.risk-danger {
  border-color: #fbc4c4;
  background: #fef0f0;
}

.risk-check.risk-warning {
  border-color: #f3d19e;
  background: #fdf6ec;
}

.risk-check.risk-safe {
  border-color: #c9e8b8;
  background: #f0f9eb;
}

.risk-check-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.risk-check-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 13px;
  color: #303133;
}

.risk-line {
  font-size: 12px;
  color: #606266;
  margin-bottom: 6px;
}

.risk-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
  font-size: 12px;
  color: #909399;
  flex-wrap: wrap;
}

.risk-alert {
  margin-top: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #f56c6c;
}

.form-tip {
  margin-left: 10px;
  font-size: 12px;
  color: #909399;
}

.value-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin: 4px 0 10px 100px;
}

.value-item {
  border: 1px solid #ebeef5;
  border-radius: 6px;
  padding: 8px 12px;
  background: #fafafa;
}

.value-label {
  font-size: 12px;
  color: #909399;
}

.value-num {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-top: 2px;
}

.value-num.value-positive {
  color: #f56565;
}

.value-num.value-negative {
  color: #48bb78;
}

.value-hint {
  margin: 0 0 10px 100px;
  font-size: 12px;
  color: #909399;
}
</style>