// Service worker: klik ikon extension membuka side panel, dan saat tombol inline
// LinkedIn diklik, simpan permintaan generate lalu buka side panel.
// Dipanggil di top-level karena service worker hidup ulang setiap sesi browser.

import {
  PENDING_GENERATE_KEY,
  type GenerateFromPageRequest,
  type PendingGenerateRequest,
} from '../shared/types'

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error)

chrome.runtime.onMessage.addListener(
  (
    message: unknown,
    sender,
    sendResponse: (response: { ok: true } | { ok: false; error: string }) => void,
  ) => {
    const req = message as Partial<GenerateFromPageRequest> | null
    if (!req || req.type !== 'BP_GENERATE_FROM_PAGE') return
    void queueGenerateAndOpenPanel(req, sender).then(sendResponse)
    return true // respons dikirim asinkron
  },
)

async function queueGenerateAndOpenPanel(
  req: Partial<GenerateFromPageRequest>,
  sender: chrome.runtime.MessageSender,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const postText = req.post?.text?.trim() ?? ''
  if (!postText) {
    return { ok: false, error: 'Teks postingan LinkedIn kosong, tidak ada bahan untuk komentar.' }
  }

  const pending: PendingGenerateRequest = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    post: { author: req.post?.author, text: postText },
    targetId: req.targetId,
    createdAt: Date.now(),
  }

  // Buka side panel dulu secara sinkron agar gesture klik user tidak hilang.
  // Race aman: side panel membaca storage saat mount dan juga mendengarkan onChanged.
  const tabId = sender.tab?.id
  const opening =
    typeof tabId === 'number'
      ? chrome.sidePanel.open({ tabId }).catch(() => {})
      : Promise.resolve()

  try {
    await chrome.storage.session.set({ [PENDING_GENERATE_KEY]: pending })
  } catch {
    return { ok: false, error: 'Gagal menyiapkan permintaan generate untuk side panel.' }
  }

  await opening
  return { ok: true }
}
