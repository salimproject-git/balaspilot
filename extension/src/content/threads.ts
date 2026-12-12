import { getPostContext } from './threads/getPostContext'
import { insertText, sendText } from './threads/reply'
import { registerContentHandlers } from './shared/router'

// Content script Threads.
//   1. BP_GET_POST_CONTEXT — baca postingan/thread yang sedang dibuka saat diminta.
//   2. BP_INSERT_TEXT      — masukkan teks ke kolom balasan (tanpa mengirim).
//   3. BP_SEND_TEXT        — masukkan teks lalu klik "Post" (hanya saat user menekan kirim).
// Tidak ada polling, tidak ada observer, tidak ada log isi postingan.

registerContentHandlers({
  getPostContext,
  insertText,
  sendText,
})
