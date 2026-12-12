export type Tone = 'friendly' | 'professional' | 'concise'

export type Role = 'customer' | 'admin'

export interface ChatMessage {
  role: Role
  message: string
}

/** Payload yang dikirim side panel ke webhook n8n. */
export interface GenerateRequest {
  conversation_id: string
  tone: Tone
  context: ChatMessage[]
}

export interface Suggestion {
  id: string
  tone: Tone
  text: string
}

export type DraftStatus = 'OK' | 'PARTIAL' | 'INSUFFICIENT'

/** Respons sinkron dari webhook n8n. */
export interface GenerateResponse {
  suggestions: Suggestion[]
  intent?: string
  missing_info: string[]
  status: DraftStatus
}

export const TONES: Tone[] = ['friendly', 'professional', 'concise']

export const TONE_LABEL: Record<Tone, string> = {
  friendly: 'Friendly',
  professional: 'Professional',
  concise: 'Concise',
}

// ---- Protokol side panel <-> content script ----

export interface GetMessagesRequest {
  type: 'BP_GET_MESSAGES'
  count: number
}

export interface InsertTextRequest {
  type: 'BP_INSERT_TEXT'
  text: string
}

export interface SendTextRequest {
  type: 'BP_SEND_TEXT'
  text: string
}

export type ContentRequest = GetMessagesRequest | InsertTextRequest | SendTextRequest

export type ContentResponse<T> = { ok: true; data: T } | { ok: false; error: string }

export interface MessageDiagnostic {
  role: Role
  /** Sinyal yang dipakai menentukan arah pesan, mis. "id:out" atau "class:in". */
  signal: string
}

export interface GetMessagesResult {
  messages: ChatMessage[]
  /** Diagnostik per pesan (tanpa isi pesan) untuk memudahkan perbaikan selector. */
  diagnostics?: MessageDiagnostic[]
  /** Info diagnostik (tanpa isi pesan) untuk memudahkan perbaikan selector. */
  meta: {
    rows: number
    skipped: number
    strategy: string
  }
}
