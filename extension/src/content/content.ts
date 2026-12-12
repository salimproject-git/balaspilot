import { getMessages } from './getMessages'
import { insertText } from './insertText'
import { sendText } from './sendMessage'
import type { ContentRequest, ContentResponse, GetMessagesResult } from '../shared/types'

// Content script hanya punya tiga tugas:
//   1. BP_GET_MESSAGES — baca n pesan terakhir saat diminta.
//   2. BP_INSERT_TEXT  — masukkan teks ke kolom ketik (tanpa mengirim).
//   3. BP_SEND_TEXT    — masukkan teks lalu klik tombol kirim (hanya saat user menekan kirim).
// Tidak ada polling, tidak ada observer, tidak ada log isi pesan.

chrome.runtime.onMessage.addListener(
  (request: ContentRequest, _sender, sendResponse: (r: ContentResponse<unknown>) => void) => {
    if (request?.type === 'BP_GET_MESSAGES') {
      try {
        const data: GetMessagesResult = getMessages(request.count)
        sendResponse({ ok: true, data })
      } catch (e) {
        sendResponse({ ok: false, error: toMessage(e) })
      }
      return
    }

    if (request?.type === 'BP_INSERT_TEXT') {
      insertText(request.text)
        .then(() => sendResponse({ ok: true, data: null }))
        .catch((e) => sendResponse({ ok: false, error: toMessage(e) }))
      return true // respons dikirim asinkron
    }

    if (request?.type === 'BP_SEND_TEXT') {
      sendText(request.text)
        .then(() => sendResponse({ ok: true, data: null }))
        .catch((e) => sendResponse({ ok: false, error: toMessage(e) }))
      return true // respons dikirim asinkron
    }
  },
)

function toMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Terjadi kesalahan di halaman WhatsApp.'
}
