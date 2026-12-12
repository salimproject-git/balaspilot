import { elementText, insertIntoElement, normalize, sleep } from '../shared/dom'
import { THREADS_SELECTORS } from './selectors'

// Masukkan / kirim balasan di Threads.
// sendText HANYA dipanggil saat user menekan tombol kirim di side panel (Aturan Keras #1).

const SEND_ATTEMPTS = 10
const SEND_INTERVAL_MS = 100

export async function insertText(text: string): Promise<void> {
  const composer = findComposer()
  if (!composer) {
    throw new Error(
      'Kolom balasan Threads tidak ditemukan. Klik "Post your reply" atau buka thread-nya dulu, lalu ulangi. ' +
        'Jika tetap gagal, salin draft secara manual dari panel.',
    )
  }
  await insertIntoElement(
    composer,
    text,
    'Teks tidak terdeteksi di kolom balasan Threads. Klik dulu kolom balasan, lalu ulangi. ' +
      'Jika tetap tidak muncul, salin draft secara manual dari panel.',
  )
}

export async function sendText(text: string): Promise<void> {
  await insertText(text)

  const button = await waitForPostButton()
  if (!button) {
    throw new Error(
      'Tombol "Post" Threads tidak ditemukan atau masih nonaktif. Pastikan teks sudah ada di kolom balasan.',
    )
  }

  button.click()

  for (let i = 0; i < 20; i += 1) {
    await sleep(100)
    const composer = findComposer()
    if (!composer || elementText(composer) === '') return
  }
  throw new Error(
    'Tombol Post sudah ditekan tetapi teks masih ada di kolom balasan. Periksa Threads dan kirim manual bila perlu.',
  )
}

function findComposer(): HTMLElement | null {
  const composers = collectComposers()
  if (composers.length === 0) return null

  // Utamakan kolom yang memang untuk membalas.
  const reply = composers.find((el) => {
    const label = `${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('data-placeholder') ?? ''}`
    return /reply|balas/i.test(label)
  })
  if (reply) return reply

  // Lalu yang isinya sudah ada teks (kemungkinan kolom yang sedang aktif).
  const filled = composers.find((el) => elementText(el).length > 0)
  if (filled) return filled

  return composers.sort(
    (a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top,
  )[0]
}

function collectComposers(): HTMLElement[] {
  const list = Array.from(
    document.querySelectorAll<HTMLElement>(THREADS_SELECTORS.composer),
  )
  const fallback =
    list.length > 0
      ? list
      : Array.from(document.querySelectorAll<HTMLElement>(THREADS_SELECTORS.composerFallback))
  return fallback.filter((el) => {
    const rect = el.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0
  })
}

function findPostButton(): HTMLElement | null {
  const composer = findComposer()
  if (!composer) return null

  let scope: HTMLElement | null = composer
  for (let depth = 0; depth < 8 && scope; depth += 1) {
    const buttons = Array.from(
      scope.querySelectorAll<HTMLElement>(THREADS_SELECTORS.postButton),
    )
    const match = buttons.find((btn) => {
      if (btn === composer || btn.contains(composer)) return false
      if (btn.getAttribute('aria-disabled') === 'true') return false
      return normalize(btn.textContent ?? '') === 'Post'
    })
    if (match) return match
    scope = scope.parentElement
  }
  return null
}

async function waitForPostButton(): Promise<HTMLElement | null> {
  for (let i = 0; i < SEND_ATTEMPTS; i += 1) {
    const button = findPostButton()
    if (button) return button
    await sleep(SEND_INTERVAL_MS)
  }
  return null
}
