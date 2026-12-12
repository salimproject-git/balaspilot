// Helper generik untuk memasukkan teks ke composer contenteditable
// (WhatsApp, Threads, LinkedIn). Modul ini TIDAK pernah mengirim pesan.

const VERIFY_ATTEMPTS = 20
const VERIFY_INTERVAL_MS = 40

export function normalize(value: string): string {
  return value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
}

export function placeCaretAtEnd(el: HTMLElement) {
  const selection = window.getSelection()
  if (!selection) return
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  selection.removeAllRanges()
  selection.addRange(range)
}

export function dispatchPaste(el: HTMLElement, text: string) {
  const data = new DataTransfer()
  data.setData('text/plain', text)
  const event = new ClipboardEvent('paste', {
    clipboardData: data,
    bubbles: true,
    cancelable: true,
  })
  el.dispatchEvent(event)
}

export function elementText(el: HTMLElement): string {
  return normalize(el.innerText || el.textContent || '')
}

export async function waitForInsert(
  el: HTMLElement,
  before: string,
  sample: string,
): Promise<boolean> {
  for (let i = 0; i < VERIFY_ATTEMPTS; i += 1) {
    const now = elementText(el)
    if (sample && now.includes(sample)) return true
    // Composer sudah berubah (bertambah) walau teks belum terbaca utuh:
    // anggap insert berhasil agar tidak memberi error palsu.
    if (now !== before && now.length > before.length) return true
    await sleep(VERIFY_INTERVAL_MS)
  }
  return false
}

export async function insertIntoElement(
  el: HTMLElement,
  text: string,
  hint: string,
): Promise<void> {
  if (!text.trim()) {
    throw new Error('Teks kosong, tidak ada yang bisa dimasukkan.')
  }

  const before = elementText(el)
  const sample = normalize(text).slice(0, 24)
  if (sample && before.includes(sample)) return // sudah ada, hindari duplikat

  el.focus()
  placeCaretAtEnd(el)

  try {
    document.execCommand('insertText', false, text)
  } catch {
    /* lanjut ke strategi berikutnya */
  }
  if (await waitForInsert(el, before, sample)) return

  dispatchPaste(el, text)
  if (await waitForInsert(el, before, sample)) return

  throw new Error(hint)
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}
