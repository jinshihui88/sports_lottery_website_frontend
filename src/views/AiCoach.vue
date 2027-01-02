<template>
  <div class="ai-coach-page">
    <div class="page-header">
      <div class="header-title">
        <h2>AI 复盘教练</h2>
        <p class="header-subtitle">
          由 DeepSeek 基于你的投注数据生成个性化复盘、问题诊断与行动建议，支持围绕报告继续追问
        </p>
      </div>
      <div class="header-actions">
        <el-select v-model="range" :disabled="generating" style="width: 130px">
          <el-option label="全部时间" value="all" />
          <el-option label="近 7 天" value="7d" />
          <el-option label="近 30 天" value="30d" />
          <el-option label="近 90 天" value="90d" />
          <el-option label="自定义区间" value="custom" />
        </el-select>
        <el-date-picker
          v-if="range === 'custom'"
          v-model="customRange"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          :disabled="generating"
          style="width: 260px"
        />
        <el-button type="primary" :loading="generating" @click="handleGenerate">
          <el-icon v-if="!generating"><MagicStick /></el-icon>
          {{ generating ? 'AI 正在分析' : '生成 AI 复盘' }}
        </el-button>
      </div>
    </div>

    <el-alert
      type="info"
      :closable="false"
      show-icon
      class="disclaimer"
      title="本页所有内容仅基于你自己的历史投注记录做复盘与纪律分析，不预测比赛结果、不推荐具体投注，也不构成任何投注建议。AI 回答由 DeepSeek 生成，请结合自身判断使用。"
    />

    <div class="coach-body">
      <div class="main-col">
        <!-- 生成中 -->
        <el-card v-if="generating" class="state-card" shadow="never">
          <div class="generating-box">
            <el-icon class="is-loading generating-icon"><MagicStick /></el-icon>
            <div class="generating-title">{{ streamingStage || 'DeepSeek 正在阅读你的投注数据并撰写复盘...' }}</div>
            <div class="generating-progress">
              <div class="generating-progress-inner" />
            </div>
            <div class="generating-sub">
              <template v-if="streamedChars > 0">已流式接收 {{ streamedChars }} 字，报告生成中，请稍候...</template>
              <template v-else>通常需要 10~30 秒，请稍候。本次分析会结合区间统计、纪律画像、资金守卫、赔率区间与跟单归因。</template>
            </div>
          </div>
        </el-card>

        <!-- 未选择报告 -->
        <el-card v-else-if="!current" class="state-card" shadow="never" v-loading="detailLoading">
          <el-empty description="选择统计区间，点击「生成 AI 复盘」开始分析；也可以从右侧历史记录中回看已生成的报告">
            <el-button type="primary" :loading="generating" @click="handleGenerate">
              <el-icon v-if="!generating"><MagicStick /></el-icon>
              生成 AI 复盘
            </el-button>
          </el-empty>
        </el-card>

        <template v-else>
          <!-- 复盘报告 -->
          <el-card class="report-card" shadow="never" v-loading="detailLoading">
            <template #header>
              <div class="card-header">
                <div class="card-title">
                  <el-icon><Opportunity /></el-icon>
                  <span>AI 复盘报告</span>
                </div>
                <div class="report-tags">
                  <el-tag size="small" type="info">{{ current.rangeLabel }}</el-tag>
                  <el-tag v-if="current.structured" size="small" type="success">结构化分析</el-tag>
                  <el-tag v-else size="small" type="warning">原始文本</el-tag>
                </div>
              </div>
            </template>

            <div class="report-meta">
              <span>{{ formatTime(current.createTime) }}</span>
              <span v-if="current.model">模型 {{ current.model }}</span>
              <span>样本 {{ current.totalBets ?? 0 }} 笔</span>
              <span>投注 ¥{{ formatNumber(current.totalAmount) }}</span>
              <span :class="profitClass(current.netProfit)">
                净收益 {{ formatSignedMoney(current.netProfit) }}
              </span>
              <span>胜率 {{ formatRate(current.winRate) }}</span>
            </div>

            <h3 class="report-headline">{{ current.headline || 'AI 复盘报告' }}</h3>

            <template v-if="current.structured">
              <section v-if="current.highlights && current.highlights.length" class="report-section">
                <div class="section-title good">
                  <el-icon><CircleCheck /></el-icon>
                  做得好的地方
                </div>
                <ul class="highlight-list">
                  <li v-for="(item, index) in current.highlights" :key="index">{{ item }}</li>
                </ul>
              </section>

              <section v-if="current.problems && current.problems.length" class="report-section">
                <div class="section-title bad">
                  <el-icon><Warning /></el-icon>
                  问题诊断
                </div>
                <div class="problem-list">
                  <div v-for="(item, index) in current.problems" :key="index" class="problem-item">
                    <div class="problem-head">
                      <span class="problem-index">{{ index + 1 }}</span>
                      <span class="problem-title">{{ item.title }}</span>
                    </div>
                    <div class="problem-line">
                      <span class="label evidence-label">数据依据</span>
                      <span class="value">{{ item.evidence || '—' }}</span>
                    </div>
                    <div class="problem-line">
                      <span class="label suggestion-label">改进建议</span>
                      <span class="value">{{ item.suggestion || '—' }}</span>
                    </div>
                  </div>
                </div>
              </section>

              <section v-if="current.actions && current.actions.length" class="report-section">
                <div class="section-title action">
                  <el-icon><Promotion /></el-icon>
                  行动建议
                </div>
                <ol class="action-list">
                  <li v-for="(item, index) in current.actions" :key="index">
                    <span class="action-index">{{ index + 1 }}</span>
                    <span class="action-text">{{ item }}</span>
                  </li>
                </ol>
              </section>

              <div v-if="current.riskWarning" class="risk-warning">
                <span class="risk-label">风险提示</span>
                <span class="risk-text">{{ current.riskWarning }}</span>
              </div>
            </template>

            <template v-else>
              <el-alert
                type="warning"
                :closable="false"
                show-icon
                class="raw-alert"
                title="模型本次输出不是标准 JSON，以下按原始文本展示，可重新生成一份。"
              />
              <pre class="raw-content">{{ current.rawContent }}</pre>
            </template>
          </el-card>

          <!-- 追问对话 -->
          <el-card class="chat-card" shadow="never">
            <template #header>
              <div class="card-header">
                <div class="card-title">
                  <el-icon><ChatDotRound /></el-icon>
                  <span>向教练追问</span>
                </div>
                <span class="card-tip">回答仅基于本次报告与数据快照</span>
              </div>
            </template>

            <div class="quick-questions">
              <el-button
                v-for="item in quickQuestions"
                :key="item"
                size="small"
                round
                :disabled="asking"
                @click="askQuick(item)"
              >
                {{ item }}
              </el-button>
            </div>

            <div ref="chatBodyRef" class="chat-body">
              <div v-if="chatLoading" class="chat-empty">正在加载历史对话...</div>
              <div v-else-if="!messages.length" class="chat-empty">
                可以点击上方快捷问题，或输入你想追问的内容，例如：为什么最近一直亏？哪个联赛应该停？
              </div>
              <div v-for="(msg, index) in messages" :key="index" class="chat-msg" :class="msg.role">
                <div class="chat-avatar">{{ msg.role === 'user' ? '我' : 'AI' }}</div>
                <div
                  class="chat-bubble"
                  :class="{
                    typing: msg.role === 'assistant' && !msg.content,
                    streaming: asking && msg.role === 'assistant' && index === messages.length - 1 && !!msg.content
                  }"
                >
                  {{ msg.content || (msg.role === 'assistant' ? '正在结合数据思考中...' : '') }}
                </div>
              </div>
            </div>

            <div class="chat-input">
              <el-input
                v-model="question"
                type="textarea"
                :rows="2"
                maxlength="500"
                show-word-limit
                resize="none"
                :disabled="asking"
                placeholder="输入你想追问的问题，Enter 发送，Shift+Enter 换行"
                @keydown.enter.exact.prevent="sendQuestion"
              />
              <el-button type="primary" :loading="asking" :disabled="!question.trim()" @click="sendQuestion">
                <el-icon v-if="!asking"><Promotion /></el-icon>
                发送
              </el-button>
            </div>
          </el-card>
        </template>
      </div>

      <!-- 右侧：历史与说明 -->
      <div class="side-col">
        <el-card class="history-card" shadow="never">
          <template #header>
            <div class="card-header">
              <div class="card-title">复盘历史</div>
              <el-button link type="primary" :loading="historyLoading" @click="loadHistory(true)">
                <el-icon><Refresh /></el-icon>
              </el-button>
            </div>
          </template>

          <div v-if="history.length" class="history-list">
            <div
              v-for="item in history"
              :key="item.id"
              class="history-item"
              :class="{ active: current && current.id === item.id }"
              @click="selectHistory(item)"
            >
              <div class="history-main">
                <div class="history-headline">{{ item.headline || 'AI 复盘报告' }}</div>
                <div class="history-meta">
                  <span>{{ item.rangeLabel }}</span>
                  <span>{{ formatTime(item.createTime) }}</span>
                </div>
                <div class="history-stats">
                  <span>样本 {{ item.totalBets ?? 0 }} 笔</span>
                  <span :class="profitClass(item.netProfit)">{{ formatSignedMoney(item.netProfit) }}</span>
                </div>
              </div>
              <el-button
                class="history-delete"
                link
                type="danger"
                size="small"
                @click.stop="removeHistory(item)"
              >
                <el-icon><Delete /></el-icon>
              </el-button>
            </div>
            <div v-if="history.length < historyTotal" class="history-more">
              <el-button link type="primary" :loading="historyLoading" @click="loadHistory(false)">
                加载更多（{{ history.length }} / {{ historyTotal }}）
              </el-button>
            </div>
          </div>
          <el-empty v-else :image-size="60" description="暂无复盘记录" />
        </el-card>

        <el-card class="tips-card" shadow="never">
          <template #header>
            <div class="card-title">复盘会看什么</div>
          </template>
          <ul class="tips-list">
            <li>区间盈亏、胜率与联赛 / 玩法分组表现</li>
            <li>纪律评分五维：计划性、克制力、追单控制、信心校准、记录完整度</li>
            <li>资金守卫：回撤、连亏、日 / 周止损线与超限强记</li>
            <li>赔率区间是否跑赢盈亏平衡线</li>
            <li>跟单与自选的真实收益归因</li>
            <li>最近投注明细中的理由、信心与计划性</li>
          </ul>
        </el-card>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import {
  MagicStick,
  Opportunity,
  CircleCheck,
  Warning,
  Promotion,
  ChatDotRound,
  Delete,
  Refresh
} from '@element-plus/icons-vue'
import {
  fetchAiReviewPage,
  fetchAiReviewDetail,
  deleteAiReview,
  fetchChatHistory,
  streamAiReview,
  streamAiChat
} from '@/utils/ai'
import type { AiReviewDetail, AiReviewPageItem, AiChatMessage, AiRangeCode } from '@/utils/ai'

const range = ref<AiRangeCode>('all')
const customRange = ref<[string, string] | null>(null)

const generating = ref(false)
const streamingStage = ref('')
const streamedChars = ref(0)
const detailLoading = ref(false)
const current = ref<AiReviewDetail | null>(null)

const history = ref<AiReviewPageItem[]>([])
const historyTotal = ref(0)
const historyLoading = ref(false)
const pageSize = 10
const pageCurrent = ref(1)

const messages = ref<AiChatMessage[]>([])
const chatLoading = ref(false)
const question = ref('')
const asking = ref(false)
const chatBodyRef = ref<HTMLElement | null>(null)

const quickQuestions = [
  '我最该优先改掉哪一个习惯？',
  '亏损主要集中在什么场景？',
  '给我下周可以执行的 3 条规则',
  '记录不完整对复盘有什么影响？'
]

const formatNumber = (value?: number | null) => {
  const num = Number(value || 0)
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : '0'
}

const formatSignedMoney = (value?: number | null) => {
  const num = Number(value || 0)
  const abs = Math.abs(num).toLocaleString('zh-CN')
  if (num > 0) return `+¥${abs}`
  if (num < 0) return `-¥${abs}`
  return '¥0'
}

const formatRate = (value?: number | null) => `${Number(value || 0).toFixed(1)}%`

const profitClass = (value?: number | null) => {
  const num = Number(value || 0)
  if (num > 0) return 'text-profit'
  if (num < 0) return 'text-loss'
  return ''
}

const formatTime = (value?: string | null) => {
  if (!value) return ''
  const parsed = dayjs(value)
  if (parsed.isValid()) return parsed.format('YYYY-MM-DD HH:mm')
  // 兼容带纳秒或非标准格式的时间串
  return String(value).replace('T', ' ').slice(0, 16)
}

const normalizeItem = (item: AiReviewPageItem): AiReviewPageItem => ({
  ...item,
  headline: item.headline || 'AI 复盘报告',
  totalBets: Number(item.totalBets || 0),
  netProfit: Number(item.netProfit || 0)
})

const loadHistory = async (reset = false) => {
  if (reset) {
    pageCurrent.value = 1
  } else {
    pageCurrent.value += 1
  }
  historyLoading.value = true
  try {
    const data = await fetchAiReviewPage({ current: pageCurrent.value, size: pageSize })
    const records = (data.records || []).map(normalizeItem)
    history.value = reset ? records : [...history.value, ...records]
    historyTotal.value = Number(data.total || 0)
  } catch (error) {
    if (!reset) pageCurrent.value -= 1
    ElMessage.error(error instanceof Error ? error.message : '复盘历史加载失败')
  } finally {
    historyLoading.value = false
  }
}

const handleGenerate = async () => {
  if (generating.value) return
  if (range.value === 'custom') {
    if (!customRange.value || customRange.value.length !== 2) {
      ElMessage.warning('请先选择自定义日期区间')
      return
    }
  }
  const payload =
    range.value === 'custom'
      ? { range: range.value, startDate: customRange.value![0], endDate: customRange.value![1] }
      : { range: range.value }

  generating.value = true
  streamingStage.value = '正在连接 AI 服务...'
  streamedChars.value = 0
  let generated: AiReviewDetail | null = null
  let streamError = ''
  try {
    await streamAiReview(payload, {
      onStage: (message) => {
        streamingStage.value = message
      },
      onDelta: (content) => {
        streamedChars.value += content.length
      },
      onDone: (detail) => {
        generated = detail
      },
      onError: (message) => {
        streamError = message
      }
    })
    if (streamError) {
      throw new Error(streamError)
    }
    const review = generated as AiReviewDetail | null
    if (!review) {
      throw new Error('AI 未返回有效内容，请稍后重试')
    }
    current.value = review
    messages.value = []
    question.value = ''
    ElMessage.success('AI 复盘报告已生成')
    await loadHistory(true)
    await loadChatHistory(review.id)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '生成 AI 复盘报告失败')
  } finally {
    generating.value = false
    streamingStage.value = ''
    streamedChars.value = 0
  }
}

const selectHistory = async (item: AiReviewPageItem) => {
  if (detailLoading.value || generating.value) return
  if (current.value && current.value.id === item.id) return
  detailLoading.value = true
  try {
    current.value = await fetchAiReviewDetail(item.id)
    messages.value = []
    question.value = ''
    await loadChatHistory(item.id)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '复盘报告加载失败')
  } finally {
    detailLoading.value = false
  }
}

const removeHistory = async (item: AiReviewPageItem) => {
  try {
    await ElMessageBox.confirm('确定删除这份 AI 复盘报告吗？删除后不可恢复。', '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteAiReview(item.id)
    ElMessage.success('已删除')
    if (current.value && current.value.id === item.id) {
      current.value = null
      messages.value = []
    }
    await loadHistory(true)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '删除失败')
  }
}

const scrollChatToBottom = async () => {
  await nextTick()
  if (chatBodyRef.value) {
    chatBodyRef.value.scrollTop = chatBodyRef.value.scrollHeight
  }
}

const loadChatHistory = async (reviewId: number) => {
  chatLoading.value = true
  try {
    const list = await fetchChatHistory(reviewId, 50)
    messages.value = (list || [])
      .filter(item => item && (item.role === 'user' || item.role === 'assistant'))
      .map(item => ({
        role: item.role === 'assistant' ? 'assistant' : 'user',
        content: item.content || ''
      }))
    await scrollChatToBottom()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '加载对话历史失败')
  } finally {
    chatLoading.value = false
  }
}

const sendQuestion = async () => {
  const q = question.value.trim()
  if (!q) {
    ElMessage.warning('请输入要追问的内容')
    return
  }
  if (!current.value) {
    ElMessage.warning('请先生成或选择一份复盘报告')
    return
  }
  if (asking.value) return

  const reviewId = current.value.id
  messages.value.push({ role: 'user', content: q })
  messages.value.push({ role: 'assistant', content: '' })
  const assistantIndex = messages.value.length - 1
  question.value = ''
  asking.value = true
  scrollChatToBottom()
  let streamError = ''
  let finished = false
  try {
    await streamAiChat(
      { reviewId, question: q },
      {
        onDelta: (content) => {
          messages.value[assistantIndex].content += content
          scrollChatToBottom()
        },
        onDone: (res) => {
          finished = true
          if (res.answer) {
            messages.value[assistantIndex].content = res.answer
          }
        },
        onError: (message) => {
          streamError = message
        }
      }
    )
    if (streamError) {
      throw new Error(streamError)
    }
    if (!finished) {
      throw new Error('AI 未返回有效内容，请稍后重试')
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI 回答失败'
    const partial = messages.value[assistantIndex]?.content || ''
    if (!partial) {
      // 没有收到任何内容：撤销本轮提问，保留输入便于重试
      messages.value.splice(assistantIndex - 1, 2)
      question.value = q
    }
    ElMessage.error(message)
  } finally {
    asking.value = false
    scrollChatToBottom()
  }
}

const askQuick = (item: string) => {
  if (asking.value) return
  question.value = item
  sendQuestion()
}

onMounted(async () => {
  await loadHistory(true)
  if (history.value.length) {
    await selectHistory(history.value[0])
  }
})
</script>

<style scoped>
.ai-coach-page {
  max-width: 1400px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.header-title h2 {
  margin: 0 0 6px;
  font-size: 22px;
  font-weight: 600;
  color: #1f2d3d;
}

.header-subtitle {
  margin: 0;
  font-size: 13px;
  color: #909399;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.disclaimer {
  margin-bottom: 16px;
}

.coach-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  align-items: start;
}

.main-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.side-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: #303133;
}

.card-tip {
  font-size: 12px;
  color: #909399;
}

.report-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

/* 生成中 */
.state-card {
  border-radius: 10px;
}

.generating-box {
  padding: 44px 20px;
  text-align: center;
}

.generating-icon {
  font-size: 34px;
  color: #409eff;
  margin-bottom: 14px;
}

.generating-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
}

.generating-sub {
  font-size: 13px;
  color: #909399;
  line-height: 1.7;
}

.generating-progress {
  position: relative;
  width: 100%;
  max-width: 360px;
  height: 4px;
  margin: 0 auto 14px;
  border-radius: 999px;
  background: #e6edf7;
  overflow: hidden;
}

.generating-progress-inner {
  position: absolute;
  top: 0;
  left: 0;
  width: 40%;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #79bbff, #409eff);
  animation: generating-slide 1.3s ease-in-out infinite;
}

@keyframes generating-slide {
  0% {
    left: -40%;
  }
  100% {
    left: 100%;
  }
}

/* 报告 */
.report-card,
.chat-card,
.history-card,
.tips-card {
  border-radius: 10px;
}

.report-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 12px;
  color: #909399;
  padding-bottom: 12px;
  border-bottom: 1px dashed #e4e7ed;
}

.report-headline {
  margin: 16px 0 4px;
  font-size: 20px;
  line-height: 1.5;
  font-weight: 600;
  color: #1f2d3d;
}

.report-section {
  margin-top: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 10px;
}

.section-title.good {
  color: #67c23a;
}

.section-title.bad {
  color: #e6a23c;
}

.section-title.action {
  color: #409eff;
}

.highlight-list {
  margin: 0;
  padding-left: 20px;
  color: #4b5563;
  font-size: 14px;
  line-height: 1.8;
}

.highlight-list li {
  margin-bottom: 4px;
}

.problem-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.problem-item {
  background: #fafbfc;
  border: 1px solid #edf0f5;
  border-radius: 10px;
  padding: 12px 14px;
}

.problem-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.problem-index {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  border-radius: 50%;
  background: #fdf6ec;
  color: #e6a23c;
  font-size: 12px;
  font-weight: 600;
}

.problem-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

.problem-line {
  display: flex;
  gap: 8px;
  font-size: 13px;
  line-height: 1.7;
  margin-top: 4px;
}

.problem-line .label {
  flex-shrink: 0;
  font-size: 12px;
  padding: 1px 6px;
  border-radius: 4px;
  height: fit-content;
  margin-top: 2px;
}

.evidence-label {
  background: #f0f2f5;
  color: #606266;
}

.suggestion-label {
  background: #ecf5ff;
  color: #409eff;
}

.problem-line .value {
  color: #4b5563;
  white-space: pre-wrap;
  word-break: break-word;
}

.action-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.action-list li {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  background: #f5f9ff;
  border-radius: 8px;
  padding: 10px 12px;
}

.action-index {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  line-height: 22px;
  text-align: center;
  border-radius: 50%;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.action-text {
  font-size: 14px;
  color: #303133;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.risk-warning {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin-top: 18px;
  padding: 12px 14px;
  border-radius: 8px;
  background: #fdf6ec;
  border: 1px solid #faecd8;
}

.risk-label {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  color: #e6a23c;
  padding: 2px 6px;
  border-radius: 4px;
  background: #fff;
  border: 1px solid #f3d19e;
}

.risk-text {
  font-size: 13px;
  color: #7c5e2a;
  line-height: 1.7;
  white-space: pre-wrap;
}

.raw-alert {
  margin-top: 16px;
}

.raw-content {
  margin: 12px 0 0;
  padding: 12px 14px;
  background: #f7f9fc;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.7;
  color: #4b5563;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
}

/* 追问 */
.quick-questions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.chat-body {
  max-height: 380px;
  min-height: 120px;
  overflow-y: auto;
  padding: 14px;
  background: #f7f9fc;
  border-radius: 10px;
}

.chat-empty {
  font-size: 13px;
  color: #909399;
  line-height: 1.8;
  text-align: center;
  padding: 26px 10px;
}

.chat-msg {
  display: flex;
  gap: 10px;
  margin-bottom: 12px;
  align-items: flex-start;
}

.chat-msg.user {
  flex-direction: row-reverse;
}

.chat-avatar {
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  line-height: 30px;
  text-align: center;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  background: #909399;
}

.chat-msg.user .chat-avatar {
  background: #409eff;
}

.chat-msg.assistant .chat-avatar {
  background: #67c23a;
}

.chat-bubble {
  max-width: 78%;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
  background: #fff;
  border: 1px solid #e4e7ed;
  color: #303133;
}

.chat-msg.user .chat-bubble {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}

.chat-msg.assistant .chat-bubble.typing {
  color: #909399;
  font-style: italic;
}

.chat-bubble.streaming::after {
  content: '▍';
  margin-left: 2px;
  color: #409eff;
  animation: caret-blink 1s step-start infinite;
}

@keyframes caret-blink {
  50% {
    opacity: 0;
  }
}

.chat-input {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  margin-top: 12px;
}

/* 历史 */
.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.history-item {
  position: relative;
  display: flex;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.2s;
}

.history-item:hover {
  background: #f5f7fa;
}

.history-item.active {
  background: #ecf5ff;
  border-color: #b3d8ff;
}

.history-main {
  flex: 1;
  min-width: 0;
}

.history-headline {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.history-meta,
.history-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
}

.history-delete {
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 0.2s;
}

.history-item:hover .history-delete {
  opacity: 1;
}

.history-more {
  text-align: center;
  margin-top: 6px;
}

.tips-list {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  color: #606266;
  line-height: 1.9;
}

.tips-list li {
  margin-bottom: 2px;
}

.text-profit {
  color: #f56c6c;
}

.text-loss {
  color: #67c23a;
}

@media (max-width: 1100px) {
  .coach-body {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
