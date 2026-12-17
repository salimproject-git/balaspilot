// Service worker: klik ikon extension membuka side panel, dan melayani
// permintaan generate komentar dari tombol inline LinkedIn.
// Dipanggil di top-level karena service worker hidup ulang setiap sesi browser.

import { loadSettings } from '../shared/settings'
import type { ContentResponse, GenerateCommentRequest, GenerateResponse, Tone } from '../shared/types'
import { requestDraft } from '../shared/webhook'
import { maskPhones } from '../utils/phoneMask'

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error)

chrome.runtime.onMessage.addListener(
  (
    message: unknown,
    _sender,
    sendResponse: (response: ContentResponse<GenerateResponse>) => void,
  ) => {
    const request = message as Partial<GenerateCommentRequest> | null
    if (!request || request.type !== 'BP_GENERATE_COMMENT') return
    void generateComment(request).then(sendResponse)
    return true // respons dikirim asinkron
  },
)

async function generateComment(
  request: Partial<GenerateCommentRequest>,
): Promise<ContentResponse<GenerateResponse>> {
  const postText = request.post?.text?.trim() ?? ''
  if (!postText) {
    return { ok: false, error: 'Teks postingan LinkedIn kosong, tidak ada bahan untuk komentar.' }
  }

  try {
    const settings = await loadSettings()
    if (!settings.webhookUrl.trim()) {
      return { ok: false, error: 'URL webhook belum diisi. Buka Pengaturan koneksi n8n.' }
    }
    if (!settings.token.trim()) {
      return {
        ok: false,
        error: 'Token belum diisi. Buka Pengaturan koneksi n8n dan samakan dengan n8n.',
      }
    }

    const userContext = settings.context.trim() ? maskPhones(settings.context.trim()) : undefined
    const data = await requestDraft(settings, {
      platform: 'linkedin',
      mode: 'comment',
      conversation_id: 'conv_local',
      tone: isTone(request.tone) ? request.tone : 'friendly',
      context: [],
      user_context: userContext,
      post: { author: request.post?.author, text: maskPhones(postText) },
    })
    return { ok: true, data }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Terjadi kesalahan tidak dikenal.' }
  }
}

function isTone(value: unknown): value is Tone {
  return value === 'friendly' || value === 'professional' || value === 'concise'
}
