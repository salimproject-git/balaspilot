import { SELECTORS } from './selectors'

/**
 * Masukkan teks ke kolom ketik WhatsApp.
 *
 * PENTING: fungsi ini tidak pernah menekan Enter, tidak mengklik tombol send,
 * dan tidak mengirim pesan. User tetap menekan Enter sendiri.
 *
 * Strategi (diuji berurutan, masing-masing diverifikasi dengan retry):
 *   1. document.execCommand('insertText') setelah caret ditaruh di akhir.
 *   2. Dispatch event 'paste' sintetis dengan DataTransfer.
 *
 * Verifikasi dilakukan beberapa kali karena WhatsApp merender isi composer
 * secara asinkron — membaca tepat setelah insert sering memberi hasil kosong
 * padahal teks sudah masuk.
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

  const before = composerText(composer)
  const sample = normalize(text).slice(0, 24)
  if (before.includes(sample)) {
    return // sudah ada, hindari duplikat saat tombol ditekan dua kali
  }

  composer.focus()
  placeCaretAtEnd(composer)

  try {
    document.execCommand('insertText', false, text)
  } catch {
    /* lanjut ke strategi berikutnya */
  }
  if (await waitForInsert(composer, before, sample)) return

  dispatchPaste(composer, text)
  if (await waitForInsert(composer, before, sample)) return

  throw new Error(
    'Teks tidak terdeteksi di kolom chat. Klik dulu kolom ketik WhatsApp, lalu ulangi. ' +
      'Jika tetap tidak muncul, salin draft secara manual dari panel.',
  )
}

const VERIFY_ATTEMPTS = 20
const VERIFY_INTERVAL_MS = 40

async function waitForInsert(
  composer: HTMLElement,
  before: string,
  sample: string,
): Promise<boolean> {
  for (let i = 0; i < VERIFY_ATTEMPTS; i += 1) {
    const now = composerText(composer)
    if (now.includes(sample)) return true
    // Composer sudah berubah (bertambah) walau teks belum terbaca utuh:
    // anggap insert berhasil agar tidak memberi error palsu.
    if (now !== before && now.length > before.length) return true
    await sleep(VERIFY_INTERVAL_MS)
  }
  return false
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function findComposer(): HTMLElement | null {
  return (
    document.querySelector<HTMLElement>(SELECTORS.composer) ??
    document.querySelector<HTMLElement>(SELECTORS.composerFallback)
  )
}

function composerText(composer: HTMLElement): string {
  return normalize(composer.innerText || composer.textContent || '')
}

function normalize(value: string): string {
  return value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
}

function placeCaretAtEnd(el: HTMLElement) {
  const selection = window.getSelection()
  if (!selection) return
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  selection.removeAllRanges()
  selection.addRange(range)
}

function dispatchPaste(composer: HTMLElement, text: string) {
  const data = new DataTransfer()
  data.setData('text/plain', text)
  const event = new ClipboardEvent('paste', {
    clipboardData: data,
    bubbles: true,
    cancelable: true,
  })
  composer.dispatchEvent(event)
}
