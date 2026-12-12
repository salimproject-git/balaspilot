import { SELECTORS } from './selectors'
import { insertIntoElement } from './shared/dom'

/**
 * Masukkan teks ke kolom ketik WhatsApp.
 *
 * PENTING: fungsi ini tidak pernah menekan Enter, tidak mengklik tombol send,
 * dan tidak mengirim pesan. User tetap menekan Enter sendiri.
 */
export async function insertText(text: string): Promise<void> {
  if (!text.trim()) {
    throw new Error('Teks kosong, tidak ada yang bisa dimasukkan.')
  }

  const composer = findComposer()
  if (!composer) {
    throw new Error(
      'Kolom ketik WhatsApp tidak ditemukan. Pastikan chat sudah terbuka dan kolom ketik terlihat.',
    )
  }

  await insertIntoElement(
    composer,
    text,
    'Teks tidak terdeteksi di kolom chat. Klik dulu kolom ketik WhatsApp, lalu ulangi. ' +
      'Jika tetap tidak muncul, salin draft secara manual dari panel.',
  )
}

function findComposer(): HTMLElement | null {
  return (
    document.querySelector<HTMLElement>(SELECTORS.composer) ??
    document.querySelector<HTMLElement>(SELECTORS.composerFallback)
  )
}
