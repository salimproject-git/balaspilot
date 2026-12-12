import { QUOTED_SELECTOR, SELECTORS } from './selectors'
import type { ChatMessage, GetMessagesResult, MessageDiagnostic, Role } from '../shared/types'

const MIN_COUNT = 1
const MAX_COUNT = 30
const MAX_TEXT_LENGTH = 2000

interface ParsedRow {
  role: Role
  text: string
  signal: string
}

/**
 * Baca n pesan terakhir dari chat yang sedang terbuka.
 * Hanya dipanggil saat user menekan tombol (tidak ada polling).
 * Tidak mencatat isi pesan ke log/storage.
 */
export function getMessages(count: number): GetMessagesResult {
  const limit = Math.min(Math.max(Math.trunc(count) || 10, MIN_COUNT), MAX_COUNT)

  const main = document.querySelector<HTMLElement>(SELECTORS.mainPanel)
  if (!main) {
    throw new Error('Panel chat tidak ditemukan. Buka salah satu chat di WhatsApp Web dulu.')
  }

  const rows = Array.from(main.querySelectorAll<HTMLElement>(SELECTORS.messageRow)).filter(
    (row) => row.querySelector(SELECTORS.messageMeta) || row.querySelector(SELECTORS.messageId),
  )
  if (rows.length === 0) {
    throw new Error(
      'Tidak ada baris pesan yang terbaca di chat ini. Pastikan chat sudah berisi pesan dan sudah selesai dimuat.',
    )
  }

  const parsed: ChatMessage[] = []
  const diagnostics: MessageDiagnostic[] = []
  let skipped = 0

  for (const row of rows) {
    const result = parseRow(row)
    if (!result) {
      skipped += 1
      continue
    }
    parsed.push({ role: result.role, message: result.text })
    diagnostics.push({ role: result.role, signal: result.signal })
  }

  if (parsed.length === 0) {
    throw new Error(
      `Ditemukan ${rows.length} baris pesan tapi teksnya tidak bisa dibaca (selector teks kemungkinan berubah).`,
    )
  }

  return {
    // DOM WhatsApp urut kronologis (atas → bawah), jadi ambil ekor.
    messages: parsed.slice(-limit),
    diagnostics: diagnostics.slice(-limit),
    meta: {
      rows: rows.length,
      skipped,
      strategy: 'selectable-text',
    },
  }
}

function parseRow(row: HTMLElement): ParsedRow | null {
  const { text, firstTextEl } = extractText(row)
  if (!text) return null

  const { role, signal } = detectRole(row, firstTextEl)

  return {
    role,
    text: text.slice(0, MAX_TEXT_LENGTH),
    signal,
  }
}

function extractText(row: HTMLElement): { text: string; firstTextEl: HTMLElement | null } {
  const candidates = Array.from(row.querySelectorAll<HTMLElement>(SELECTORS.messageText)).filter(
    (el) => !el.closest(QUOTED_SELECTOR),
  )

  const parts = candidates
    .map((el) => (el.textContent ?? '').trim())
    .filter((t) => t.length > 0)

  return { text: parts.join('\n').trim(), firstTextEl: candidates[0] ?? null }
}

/**
 * Tentukan arah pesan dengan beberapa sinyal, dari yang paling kuat:
 *  1. Ekor bubble: data-testid="tail-out" (kita) / "tail-in" (lawan bicara).
 *  2. Posisi teks di panel: kanan = kita, kiri = lawan bicara.
 *  3. Nama pengirim di data-pre-plain-text dibandingkan nama chat di header.
 */
function detectRole(
  row: HTMLElement,
  textEl: HTMLElement | null,
): { role: Role; signal: string } {
  if (row.querySelector(SELECTORS.tailOutgoing)) return { role: 'admin', signal: 'tail:out' }
  if (row.querySelector(SELECTORS.tailIncoming)) return { role: 'customer', signal: 'tail:in' }

  const main = row.closest<HTMLElement>(SELECTORS.mainPanel)
  if (main && textEl) {
    const m = main.getBoundingClientRect()
    const t = textEl.getBoundingClientRect()
    if (t.width > 0 && m.width > 0) {
      const leftGap = t.left - m.left
      const rightGap = m.right - t.right
      return rightGap < leftGap - 24
        ? { role: 'admin', signal: 'align:right' }
        : { role: 'customer', signal: 'align:left' }
    }
  }

  const chatName = normalizeName(
    document.querySelector<HTMLElement>(SELECTORS.chatHeaderTitle)?.getAttribute('title') ??
      document.querySelector<HTMLElement>(SELECTORS.chatHeaderTitle)?.textContent ??
      '',
  )
  const speaker = normalizeName(
    row.querySelector(SELECTORS.messageMeta)?.getAttribute('data-pre-plain-text') ?? '',
  )
  if (chatName && speaker) {
    return speaker === chatName
      ? { role: 'customer', signal: 'meta:in' }
      : { role: 'admin', signal: 'meta:out' }
  }

  return { role: 'customer', signal: 'none' }
}

/** Rapikan nama: buang karakter arah, spasi ganda, dan prefiks waktu/meta. */
function normalizeName(raw: string): string {
  let value = raw.replace(/[\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim()
  // Format meta: "[9:23 AM, 12/9/2026] Mario Telkomsel: " -> ambil nama saja.
  const close = value.lastIndexOf(']')
  if (close >= 0) value = value.slice(close + 1).trim()
  return value.replace(/:$/, '').trim()
}
