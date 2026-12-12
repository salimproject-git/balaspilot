import { insertText, sendText } from './linkedin/comment'
import { getPostContext } from './linkedin/getPostContext'
import { installCommentButton } from './linkedin/injectButton'
import { registerContentHandlers } from './shared/router'

// Content script LinkedIn.
//   1. BP_GET_POST_CONTEXT — baca postingan yang dipilih / terlihat saat diminta.
//   2. BP_INSERT_TEXT      — masukkan teks ke kolom komentar (tanpa mengirim).
//   3. BP_SEND_TEXT        — masukkan teks lalu klik "Post" (hanya saat user menekan kirim).
// Tombol "BalasPilot" di area komentar hanya memilih target, tidak memanggil AI.
// Tidak ada polling, tidak ada observer, tidak ada log isi postingan.

registerContentHandlers({
  getPostContext,
  insertText,
  sendText,
})

installCommentButton()
