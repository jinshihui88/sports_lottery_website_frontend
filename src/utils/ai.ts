/// <reference types="vite/client" />
import api from '@/utils/api'
import { ElMessage } from 'element-plus'
import type { ApiResponse } from '@/types'

/** 统计区间编码 */
export type AiRangeCode = '7d' | '30d' | '90d' | 'all' | 'custom'

/** 问题诊断项 */
export interface AiReviewProblem {
  title: string
  evidence: string
  suggestion: string
}

/** AI 复盘报告详情 */
export interface AiReviewDetail {
  id: number
  rangeCode: string
  rangeLabel: string
  periodStart?: string | null
  periodEnd?: string | null
  headline: string
  highlights: string[]
  problems: AiReviewProblem[]
  actions: string[]
  riskWarning: string
  structured: boolean
  rawContent?: string | null
  model?: string
  createTime?: string
  totalBets?: number
  totalAmount?: number
  netProfit?: number
  winRate?: number
}

/** AI 复盘历史列表项 */
export interface AiReviewPageItem {
  id: number
  rangeCode: string
  rangeLabel: string
  periodStart?: string | null
  periodEnd?: string | null
  headline: string
  totalBets?: number
  netProfit?: number
  createTime?: string
}

/** 分页结果 */
export interface AiReviewPage {
  records: AiReviewPageItem[]
  total: number
  current: number
  size: number
  pages?: number
}

/** 对话消息 */
export interface AiChatMessage {
  role: 'user' | 'assistant'
  content: string
}

/** 追问响应 */
export interface AiChatResult {
  reviewId?: number | null
  answer: string
  model?: string
}

/** 生成复盘请求参数 */
export interface AiGeneratePayload {
  range: AiRangeCode | string
  startDate?: string
  endDate?: string
}

/** AI 接口超时时间：模型生成耗时较长 */
const AI_TIMEOUT = 120000

/** 生成 AI 复盘报告 */
export const generateAiReview = async (payload: AiGeneratePayload): Promise<AiReviewDetail> => {
  const res = (await api.post('/ai/reviews', payload, { timeout: AI_TIMEOUT })) as ApiResponse<AiReviewDetail>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '生成 AI 复盘报告失败')
  }
  return res.data
}

/** 查询 AI 复盘历史（分页） */
export const fetchAiReviewPage = async (params: { current: number; size: number }): Promise<AiReviewPage> => {
  const res = (await api.get('/ai/reviews', { params })) as ApiResponse<AiReviewPage>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '查询复盘历史失败')
  }
  return res.data
}

/** 查询 AI 复盘报告详情 */
export const fetchAiReviewDetail = async (id: number): Promise<AiReviewDetail> => {
  const res = (await api.get(`/ai/reviews/${id}`)) as ApiResponse<AiReviewDetail>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || '查询复盘报告失败')
  }
  return res.data
}

/** 删除 AI 复盘报告 */
export const deleteAiReview = async (id: number): Promise<void> => {
  const res = (await api.delete(`/ai/reviews/${id}`)) as ApiResponse<string>
  if (res.code !== 200) {
    throw new Error(res.message || '删除复盘报告失败')
  }
}

/** 向 AI 复盘教练追问 */
export const askAiCoach = async (payload: {
  reviewId?: number | null
  range?: string
  startDate?: string
  endDate?: string
  question: string
  history?: AiChatMessage[]
}): Promise<AiChatResult> => {
  const res = (await api.post('/ai/chat', payload, { timeout: AI_TIMEOUT })) as ApiResponse<AiChatResult>
  if (res.code !== 200 || !res.data) {
    throw new Error(res.message || 'AI 回答失败')
  }
  return res.data
}

/** 对话历史消息 */
export interface AiChatHistoryItem {
  id: number
  role: 'user' | 'assistant'
  content: string
  model?: string
  createTime?: string
}

/** 查询指定复盘报告的对话历史（按时间正序） */
export const fetchChatHistory = async (reviewId?: number | null, limit = 50): Promise<AiChatHistoryItem[]> => {
  const params: Record<string, string | number> = { limit }
  if (reviewId !== null && reviewId !== undefined) {
    params.reviewId = reviewId
  }
  const res = (await api.get('/ai/chat/history', { params })) as ApiResponse<AiChatHistoryItem[]>
  if (res.code !== 200) {
    throw new Error(res.message || '加载对话历史失败')
  }
  return res.data || []
}

/** SSE 事件回调 */
export type SseEventHandler = (event: string, data: any) => void

/**
 * 以 POST + fetch 读取 SSE 流（EventSource 无法携带 Authorization 头与 POST 请求体）
 */
export const postSseStream = async (
  path: string,
  body: unknown,
  onEvent: SseEventHandler,
  signal?: AbortSignal
): Promise<void> => {
  const token = localStorage.getItem('token')
  const baseURL = import.meta.env.VITE_API_BASE_URL || '/api'
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream'
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${baseURL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal
  })

  if (response.status === 401) {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    ElMessage.error('登录已过期，请重新登录')
    window.location.href = '/login'
    throw new Error('登录已过期，请重新登录')
  }
  if (!response.ok) {
    let message = `请求失败（HTTP ${response.status}）`
    try {
      const errorBody = await response.json()
      if (errorBody?.message) message = errorBody.message
    } catch {
      // 忽略错误体解析失败
    }
    throw new Error(message)
  }
  if (!response.body) {
    throw new Error('当前浏览器不支持流式响应')
  }

  const handleFrame = (frame: string) => {
    const lines = frame.split('\n')
    let event = 'message'
    const dataLines: string[] = []
    for (const rawLine of lines) {
      const line = rawLine.replace(/\r$/, '')
      if (!line || line.startsWith(':')) continue
      if (line.startsWith('event:')) {
        event = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart())
      }
    }
    if (!dataLines.length) return
    const rawData = dataLines.join('\n')
    let data: any = rawData
    try {
      data = JSON.parse(rawData)
    } catch {
      data = rawData
    }
    onEvent(event, data)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      buffer = buffer.replace(/\r\n/g, '\n')
      let boundary = buffer.indexOf('\n\n')
      while (boundary >= 0) {
        const frame = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        handleFrame(frame)
        boundary = buffer.indexOf('\n\n')
      }
    }
    buffer += decoder.decode()
    if (buffer.trim()) {
      handleFrame(buffer.replace(/\r\n/g, '\n'))
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // 忽略释放失败
    }
  }
}

/** 复盘报告流式事件回调 */
export interface AiReviewStreamHandlers {
  onStage?: (message: string) => void
  onDelta?: (content: string) => void
  onDone?: (detail: AiReviewDetail) => void
  onError?: (message: string) => void
}

/** 流式生成 AI 复盘报告 */
export const streamAiReview = (
  payload: AiGeneratePayload,
  handlers: AiReviewStreamHandlers,
  signal?: AbortSignal
): Promise<void> => {
  return postSseStream(
    '/ai/reviews/stream',
    payload,
    (event, data) => {
      if (event === 'stage') {
        handlers.onStage?.(String(data?.message || ''))
      } else if (event === 'delta') {
        handlers.onDelta?.(String(data?.content || ''))
      } else if (event === 'done') {
        handlers.onDone?.(data as AiReviewDetail)
      } else if (event === 'error') {
        handlers.onError?.(String(data?.message || '生成 AI 复盘报告失败'))
      }
    },
    signal
  )
}

/** 对话流式事件回调 */
export interface AiChatStreamHandlers {
  onStage?: (message: string) => void
  onDelta?: (content: string) => void
  onDone?: (result: AiChatResult) => void
  onError?: (message: string) => void
}

/** 流式向 AI 复盘教练追问 */
export const streamAiChat = (
  payload: { reviewId?: number | null; question: string },
  handlers: AiChatStreamHandlers,
  signal?: AbortSignal
): Promise<void> => {
  return postSseStream(
    '/ai/chat/stream',
    payload,
    (event, data) => {
      if (event === 'stage') {
        handlers.onStage?.(String(data?.message || ''))
      } else if (event === 'delta') {
        handlers.onDelta?.(String(data?.content || ''))
      } else if (event === 'done') {
        handlers.onDone?.(data as AiChatResult)
      } else if (event === 'error') {
        handlers.onError?.(String(data?.message || 'AI 回答失败'))
      }
    },
    signal
  )
}
