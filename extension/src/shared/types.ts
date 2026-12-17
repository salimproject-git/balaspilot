export type Tone = 'friendly' | 'professional' | 'concise'

export type Role = 'customer' | 'admin'

export type Platform = 'whatsapp' | 'threads' | 'linkedin'

/** reply_dm = balas chat WhatsApp; comment = komentar/reply di postingan sosial. */
export type Mode = 'reply_dm' | 'comment'

export interface ChatMessage {
  role: Role
  message: string
}

/** Postingan sumber untuk Threads/LinkedIn (tanpa data pribadi tambahan). */
export interface PostInfo {
  author?: string
  text: string
}

/** Payload yang dikirim side panel ke webhook n8n. */
export interface GenerateRequest {
  platform: Platform
  mode: Mode
  conversation_id: string
  tone: Tone
  context: ChatMessage[]
  /** Konteks jawaban dari user (opsional). Dipakai AI sebagai dasar sudut pandang. */
  user_context?: string
  /** Hanya untuk platform sosial. */
  post?: PostInfo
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

/** Baca teks postingan aktif (Threads/LinkedIn). */
export interface GetPostContextRequest {
  type: 'BP_GET_POST_CONTEXT'
  count: number
  /** Post yang dipilih lewat tombol Generate yang disuntik ke halaman. */
  targetId?: string
}

export type ContentRequest =
  | GetMessagesRequest
  | InsertTextRequest
  | SendTextRequest
  | GetPostContextRequest

/** Dikirim content script LinkedIn saat tombol Generate di komentar diklik. */
export interface TargetSelectedMessage {
  type: 'BP_TARGET_SELECTED'
  platform: Platform
  targetId: string
}

/**
 * Dikirim content script LinkedIn saat tombol inline "BalasPilot" di komentar diklik.
 * Background menyimpan permintaan ini lalu membuka side panel; draft tampil di side panel.
 */
export interface GenerateFromPageRequest {
  type: 'BP_GENERATE_FROM_PAGE'
  post: PostInfo
  targetId?: string
}

/** Permintaan generate yang disimpan sementara di chrome.storage.session untuk side panel. */
export interface PendingGenerateRequest {
  id: string
  post: PostInfo
  targetId?: string
  createdAt: number
}

export const PENDING_GENERATE_KEY = 'bp_pending_generate'

export interface GetPostContextResult {
  post: PostInfo
  meta: {
    strategy: string
  }
}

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
