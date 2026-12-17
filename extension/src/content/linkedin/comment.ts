import { elementText, insertIntoElement, isVisible, sleep } from '../shared/dom'
import { LINKEDIN_SELECTORS } from './selectors'

// Masukkan / kirim komentar di LinkedIn.
// sendText HANYA dipanggil saat user menekan tombol kirim di side panel (Aturan Keras #1).

const BUTTON_ATTEMPTS = 10
const BUTTON_INTERVAL_MS = 100

export async function insertText(text: string): Promise<void> {
  const editor = findCommentEditor()
  if (!editor) {
    throw new Error(
      'Kolom komentar LinkedIn belum terbuka. Klik tombol "Comment" di postingan dulu, lalu ulangi. ' +
        'Jika tetap gagal, salin draft secara manual dari panel.',
    )
  }
  await insertIntoElement(
    editor,
    text,
    'Teks tidak terdeteksi di kolom komentar LinkedIn. Klik dulu kolom komentar, lalu ulangi. ' +
      'Jika tetap tidak muncul, salin draft secara manual dari panel.',
  )
}

export async function sendText(text: string): Promise<void> {
  await insertText(text)

  const button = await waitForSubmitButton()
  if (!button) {
    throw new Error(
      'Tombol "Post" komentar LinkedIn tidak ditemukan atau masih nonaktif. Pastikan teks sudah ada di kolom komentar.',
    )
  }

  button.click()

  for (let i = 0; i < 20; i += 1) {
    await sleep(100)
    const editor = findCommentEditor()
    if (!editor || elementText(editor) === '') return
  }
  throw new Error(
    'Tombol Post sudah ditekan tetapi komentar masih ada di kolom. Periksa LinkedIn dan kirim manual bila perlu.',
  )
}

function findCommentEditor(): HTMLElement | null {
  const editors = Array.from(
    document.querySelectorAll<HTMLElement>(LINKEDIN_SELECTORS.commentEditor),
  ).filter(isCommentEditor)
  if (editors.length === 0) return null

  const active = document.activeElement
  const focused = editors.find((el) => el === active || el.contains(active))
  if (focused) return focused

  const filled = editors.find((el) => elementText(el).length > 0)
  if (filled) return filled

  return editors[0]
}

/** UI 2026 memakai aria-label "Text editor for creating comment"; legacy lewat commentBox. */
function isCommentEditor(el: HTMLElement): boolean {
  if (!isVisible(el)) return false
  const label = `${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('data-placeholder') ?? ''}`
  if (/comment|komentar/i.test(label)) return true
  return !!el.closest(LINKEDIN_SELECTORS.commentBox)
}

function findSubmitButton(): HTMLButtonElement | null {
  const editor = findCommentEditor()
  if (!editor) return null

  // Cari leluhur terdekat yang memuat tombol submit (UI 2026 tidak punya commentBox).
  let scope: HTMLElement | null = editor.parentElement
  let box: HTMLElement | null = null
  for (let depth = 0; depth < 8 && scope; depth += 1) {
    if (scope.querySelector(LINKEDIN_SELECTORS.submitButton)) {
      box = scope
      break
    }
    scope = scope.parentElement
  }

  const buttons = Array.from(
    (box ?? document).querySelectorAll<HTMLButtonElement>(LINKEDIN_SELECTORS.submitButton),
  )
  return (
    buttons.find(
      (btn) =>
        isVisible(btn) && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true',
    ) ?? null
  )
}

async function waitForSubmitButton(): Promise<HTMLButtonElement | null> {
  for (let i = 0; i < BUTTON_ATTEMPTS; i += 1) {
    const button = findSubmitButton()
    if (button) return button
    await sleep(BUTTON_INTERVAL_MS)
  }
  return null
}
