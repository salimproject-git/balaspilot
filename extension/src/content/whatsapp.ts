import { getMessages } from './getMessages'
import { insertText } from './insertText'
import { sendText } from './sendMessage'
import { registerContentHandlers } from './shared/router'

// Content script WhatsApp Web.
//   1. BP_GET_MESSAGES — baca n pesan terakhir saat diminta.
//   2. BP_INSERT_TEXT  — masukkan teks ke kolom ketik (tanpa mengirim).
//   3. BP_SEND_TEXT    — masukkan teks lalu klik tombol kirim (hanya saat user menekan kirim).
// Tidak ada polling, tidak ada observer, tidak ada log isi pesan.

registerContentHandlers({
  getMessages,
  insertText,
  sendText,
})
