import { isVisible } from '../shared/dom'
import type { GetPostContextRequest, GetPostContextResult } from '../../shared/types'
import { LINKEDIN_SELECTORS } from './selectors'
import { extractActivityId, getSelectedTargetId } from './target'

// Baca teks postingan LinkedIn yang sedang dibuka / dipilih.
// Hanya dipanggil saat user menekan Generate (side panel) atau tombol inline
// "BalasPilot" di kolom komentar (tidak ada polling).

const MAX_TEXT_LENGTH = 2000
const MAX_CARD_CLIMB = 15

export function getPostContext(request: GetPostContextRequest): GetPostContextResult {
  const { container, strategy } = findTargetPost(request.targetId)
  return readPost(container, strategy)
}

/**
 * Baca postingan yang memiliki kolom komentar tertentu.
 * Dipakai tombol inline di kolom komentar agar yang dibaca pasti postingan itu.
 */
export function getPostContextForEditor(editor: HTMLElement): GetPostContextResult {
  const card = findCardForEditor(editor)
  if (card) return readPost(card, 'editor')
  const { container, strategy } = findTargetPost()
  return readPost(container, strategy)
}

function readPost(container: HTMLElement, strategy: string): GetPostContextResult {
  const text = extractPostText(container)
  if (!text) {
    throw new Error(
      'Teks postingan LinkedIn tidak terbaca. Pastikan postingan sudah tampil penuh, lalu coba lagi.',
    )
  }
  return {
    post: { author: extractAuthor(container), text: text.slice(0, MAX_TEXT_LENGTH) },
    meta: { strategy },
  }
}

function findTargetPost(targetId?: string): { container: HTMLElement; strategy: string } {
  const posts = collectPosts()
  if (posts.length === 0) {
    throw new Error('Tidak ada postingan LinkedIn yang terbaca. Buka satu postingan di feed dulu.')
  }

  const wanted = targetId ?? getSelectedTargetId() ?? activityIdFromUrl()
  if (wanted) {
    const match = posts.find(
      (post) => extractActivityId(post) === wanted || !!post.querySelector(`a[href*="${wanted}"]`),
    )
    if (match) return { container: match, strategy: `target:${wanted}` }
  }

  // Tidak ada target eksplisit: pilih postingan terlihat paling atas di viewport.
  const visible = posts
    .filter((post) => isVisible(post) && extractPostText(post).length > 0)
    .sort((a, b) => {
      const ra = a.getBoundingClientRect()
      const rb = b.getBoundingClientRect()
      const va = ra.bottom > 0 && ra.top < window.innerHeight
      const vb = rb.bottom > 0 && rb.top < window.innerHeight
      if (va !== vb) return va ? -1 : 1
      return Math.abs(ra.top) - Math.abs(rb.top)
    })

  return { container: visible[0] ?? posts[0], strategy: visible[0] ? 'viewport' : 'first' }
}

function collectPosts(): HTMLElement[] {
  const cards: HTMLElement[] = []
  const add = (el: Element | null) => {
    if (!(el instanceof HTMLElement)) return
    if (cards.includes(el)) return
    if (!extractPostText(el)) return
    cards.push(el)
  }

  // UI 2026: setiap kartu postingan adalah [role="listitem"] yang punya kontrol Comment.
  document.querySelectorAll<HTMLElement>(LINKEDIN_SELECTORS.commentControl).forEach((control) => {
    add(control.closest('[role="listitem"]'))
  })
  if (cards.length > 0) return cards

  // Fallback: selector kartu (UI 2026 mainFeed + legacy).
  document
    .querySelectorAll<HTMLElement>(LINKEDIN_SELECTORS.postContainer)
    .forEach((post) => {
      // Buang elemen bersarang agar satu postingan tidak terhitung berkali-kali.
      if (post.parentElement?.closest(LINKEDIN_SELECTORS.postContainer)) return
      add(post)
    })
  return cards
}

/** Cari kartu postingan yang membungkus sebuah editor komentar. */
function findCardForEditor(editor: HTMLElement): HTMLElement | null {
  let current: HTMLElement | null = editor
  for (let depth = 0; depth < MAX_CARD_CLIMB && current; depth += 1) {
    const isCard =
      current.matches('[role="listitem"]') ||
      current.matches(LINKEDIN_SELECTORS.postContainer) ||
      !!current.querySelector(LINKEDIN_SELECTORS.commentControl)
    if (isCard && current.querySelector(LINKEDIN_SELECTORS.commentControl)) {
      if (extractPostText(current)) return current
    }
    current = current.parentElement
  }
  return null
}

function activityIdFromUrl(): string | null {
  const match = window.location.href.match(/urn:li:activity:(\d+)/)
  return match ? match[1] : null
}

function extractPostText(container: HTMLElement): string {
  const nodes = Array.from(
    container.querySelectorAll<HTMLElement>(LINKEDIN_SELECTORS.postText),
  )
  for (const el of nodes) {
    if (isCommentText(el, container)) continue
    if (el.closest('button, [role="button"]')) continue
    const text = cleanText(el.innerText || el.textContent || '')
    if (text) return text
  }
  return ''
}

/** Buang kotak teks milik komentar / editor, bukan isi postingan. */
function isCommentText(el: HTMLElement, card: HTMLElement): boolean {
  if (el.closest('[role="textbox"], [contenteditable="true"], .ql-editor')) return true
  if (el.closest(LINKEDIN_SELECTORS.commentBox)) return true
  // UI 2026: komentar berupa [role="listitem"] bersarang di dalam kartu postingan.
  const item = el.closest('[role="listitem"]')
  if (item && item !== card && card.contains(item)) return true
  return false
}

function extractAuthor(container: HTMLElement): string | undefined {
  // UI 2026: label tombol menu postingan berisi nama penulis.
  const menu = container.querySelector<HTMLElement>(LINKEDIN_SELECTORS.postMenu)
  const label = menu?.getAttribute('aria-label') ?? ''
  const fromMenu = label.replace(/^Open control menu for post by\s+/i, '').trim()
  if (fromMenu && fromMenu !== label) return fromMenu.slice(0, 80)

  const el = container.querySelector<HTMLElement>(LINKEDIN_SELECTORS.postAuthor)
  if (el) {
    const line = firstLine(el.innerText || el.textContent || '')
    if (line) return line.slice(0, 80)
  }

  // Fallback terakhir: tautan profil pertama di kartu (biasanya penulis).
  const profile = container.querySelector<HTMLAnchorElement>(
    'a[href*="/in/"], a[href*="/company/"]',
  )
  if (profile) {
    const line = firstLine(profile.innerText || profile.textContent || '')
    if (line && line.length <= 80) return line
  }
  return undefined
}

function firstLine(value: string): string {
  return value
    .split('\n')
    .map((part) => part.trim())
    .find((part) => part.length > 0) ?? ''
}

function cleanText(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
