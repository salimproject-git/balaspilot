import type { Settings } from './settings'
import type { GenerateRequest, GenerateResponse, Suggestion, Tone } from './types'

const TIMEOUT_MS = 30_000

export async function requestDraft(
  settings: Settings,
  request: GenerateRequest,
): Promise<GenerateResponse> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(settings.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-BP-Token': settings.token,
      },
      body: JSON.stringify(request),
      signal: controller.signal,
    })
  } catch {
    if (controller.signal.aborted) {
      throw new Error('Webhook tidak merespons dalam 30 detik. Periksa workflow n8n lalu coba lagi.')
    }
    throw new Error('Webhook tidak bisa dihubungi. Periksa URL di Pengaturan dan status workflow n8n.')
  } finally {
    clearTimeout(timer)
  }

  if (response.status === 401) {
    throw new Error('Token ditolak. Samakan token di Pengaturan dengan node "Config Token" di n8n.')
  }
  if (!response.ok) {
    throw new Error(`Webhook membalas dengan status ${response.status}.`)
  }

  let raw: unknown
  try {
    raw = await response.json()
  } catch {
    throw new Error('Respons webhook bukan JSON valid.')
  }
  return parseResponse(raw, request.tone)
}

function parseResponse(raw: unknown, requestedTone: Tone): GenerateResponse {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format respons webhook tidak dikenali.')
  }
  const data = raw as Record<string, unknown>
  if (!Array.isArray(data.suggestions)) {
    throw new Error('Respons webhook tidak berisi daftar "suggestions".')
  }

  const suggestions: Suggestion[] = []
  for (const item of data.suggestions) {
    if (!item || typeof item !== 'object') continue
    const s = item as Record<string, unknown>
    const text = typeof s.text === 'string' ? s.text.trim() : ''
    if (!text) continue
    suggestions.push({
      id: typeof s.id === 'string' && s.id ? s.id : `s${suggestions.length + 1}`,
      tone: isTone(s.tone) ? s.tone : requestedTone,
      text,
    })
  }
  if (suggestions.length === 0) {
    throw new Error('Webhook tidak mengembalikan draft. Coba Generate lagi.')
  }

  const missing = Array.isArray(data.missing_info)
    ? data.missing_info.filter((m): m is string => typeof m === 'string')
    : []
  const status =
    data.status === 'PARTIAL' || data.status === 'INSUFFICIENT' ? data.status : 'OK'
  const intent = typeof data.intent === 'string' ? data.intent : undefined

  return { suggestions, intent, missing_info: missing, status }
}

function isTone(value: unknown): value is Tone {
  return value === 'friendly' || value === 'professional' || value === 'concise'
}
