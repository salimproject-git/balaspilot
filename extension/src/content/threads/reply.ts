import { elementText, insertIntoElement, isVisible, normalize, sleep } from '../shared/dom'
import { THREADS_SELECTORS } from './selectors'

// Masukkan / kirim balasan di Threads.
// sendText HANYA dipanggil saat user menekan tombol kirim di side panel (Aturan Keras #1).

const SEND_ATTEMPTS = 30
const SEND_INTERVAL_MS = 100
const SENT_ATTEMPTS = 30
const SENT_INTERVAL_MS = 100
const MAX_SCOPE_DEPTH = 15
const POST_LABELS = /^(post|posting|kirim)$/i

const INSERT_HINT =
  'Teks tidak terdeteksi di kolom balasan Threads. Klik dulu kolom balasan, lalu ulangi. ' +
  'Jika tetap tidak muncul, salin draft secara manual dari panel.'

export async function insertText(text: string): Promise<void> {
  const composer = findComposer()
  if (!composer) {
    throw new Error(
      'Kolom balasan Threads tidak ditemukan. Klik "Post your reply" atau buka thread-nya dulu, lalu ulangi. ' +
        'Jika tetap gagal, salin draft secara manual dari panel.',
    )
  }
  await insertIntoElement(composer, text, INSERT_HINT)
}

export async function sendText(text: string): Promise<void> {
  const composer = findComposer()
  if (!composer) {
    throw new Error(
      'Kolom balasan Threads tidak ditemukan. Klik "Post your reply" atau buka thread-nya dulu, lalu ulangi.',
    )
  }

  await insertIntoElement(composer, text, INSERT_HINT)

  const button = await waitForPostButton(composer)
  if (!button) {
    const nearby = describeNearbyButtons(composer)
    throw new Error(
      'Tombol "Post" Threads tidak ditemukan. Pastikan teks sudah ada di kolom balasan, ' +
        'lalu kirim manual lewat tombol Post di halaman Threads.' +
        (nearby ? ` Tombol terdekat: ${nearby}` : ''),
    )
  }

  button.click()

  if (await waitForSent(composer)) return
  throw new Error(
    'Tombol Post sudah ditekan tetapi balasan belum terkirim. Tombol mungkin masih nonaktif di Threads; ' +
      'periksa halaman Threads dan kirim manual bila perlu.',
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
  return fallback.filter(isVisible)
}

function isPostButton(btn: HTMLElement, composer: HTMLElement): boolean {
  if (btn === composer || btn.contains(composer)) return false
  const text = normalize(btn.textContent ?? '')
  const label = normalize(btn.getAttribute('aria-label') ?? '')
  // Tombol "Post" Threads bisa berupa teks di dalam div[role="button"] atau
  // tombol ikon tanpa teks yang hanya punya aria-label="Post".
  return POST_LABELS.test(text) || POST_LABELS.test(label)
}

function isEnabled(btn: HTMLElement): boolean {
  if (btn.getAttribute('aria-disabled') === 'true') return false
  return !(btn as HTMLButtonElement).disabled
}

/** Kumpulkan kandidat tombol Post di sekitar composer, tanpa melihat status aktif. */
function collectPostButtons(composer: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = []
  const seen = new Set<HTMLElement>()

  const scan = (root: HTMLElement) => {
    const buttons = Array.from(root.querySelectorAll<HTMLElement>(THREADS_SELECTORS.postButton))
    for (const btn of buttons) {
      if (seen.has(btn)) continue
      seen.add(btn)
      if (isPostButton(btn, composer) && isVisible(btn)) found.push(btn)
    }
  }

  // Telusuri dari composer naik ke atas sampai dialog pembungkusnya.
  let scope: HTMLElement | null = composer
  for (let depth = 0; depth < MAX_SCOPE_DEPTH && scope; depth += 1) {
    scan(scope)
    if (found.length > 0) return found
    if (scope.getAttribute('role') === 'dialog') break
    scope = scope.parentElement
  }

  // Fallback: cari di dialog mana pun yang terlihat di halaman.
  document.querySelectorAll<HTMLElement>('[role="dialog"]').forEach((dialog) => {
    if (isVisible(dialog)) scan(dialog)
  })
  return found
}

/** Ringkasan tombol di sekitar composer, dipakai untuk pesan error saat Post tidak ketemu. */
function describeNearbyButtons(composer: HTMLElement): string {
  const labels: string[] = []
  let scope: HTMLElement | null = composer
  for (let depth = 0; depth < MAX_SCOPE_DEPTH && scope; depth += 1) {
    scope.querySelectorAll<HTMLElement>(THREADS_SELECTORS.postButton).forEach((btn) => {
      if (btn.contains(composer) || !isVisible(btn)) return
      const text = normalize(btn.textContent ?? '').slice(0, 20)
      const label = normalize(btn.getAttribute('aria-label') ?? '').slice(0, 20)
      const desc = [text ? `"${text}"` : '', label ? `aria="${label}"` : '']
        .filter(Boolean)
        .join(' ')
      if (desc && !labels.includes(desc)) labels.push(desc)
    })
    if (labels.length >= 6 || scope.getAttribute('role') === 'dialog') break
    scope = scope.parentElement
  }
  return labels.slice(0, 6).join(', ')
}

async function waitForPostButton(composer: HTMLElement): Promise<HTMLElement | null> {
  let disabledCandidate: HTMLElement | null = null
  for (let i = 0; i < SEND_ATTEMPTS; i += 1) {
    const candidates = collectPostButtons(composer)
    const enabled = candidates.find(isEnabled)
    if (enabled) return enabled
    disabledCandidate = disabledCandidate ?? candidates[0] ?? null
    await sleep(SEND_INTERVAL_MS)
  }
  // Threads kadang tidak memperbarui aria-disabled setelah teks dimasukkan.
  // Tombol tetap diklik (hanya karena user menekan kirim) dan hasilnya diverifikasi.
  return disabledCandidate
}

/** Terkirim bila composer terlepas dari DOM atau sudah kosong lagi. */
async function waitForSent(composer: HTMLElement): Promise<boolean> {
  for (let i = 0; i < SENT_ATTEMPTS; i += 1) {
    await sleep(SENT_INTERVAL_MS)
    if (!composer.isConnected) return true
    if (elementText(composer) === '') return true
  }
  return false
}
