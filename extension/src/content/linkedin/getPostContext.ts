import { isVisible } from '../shared/dom'
import type { GetPostContextRequest, GetPostContextResult } from '../../shared/types'
import { LINKEDIN_SELECTORS } from './selectors'
import { extractActivityId, getSelectedTargetId } from './target'

// Baca teks postingan LinkedIn yang sedang dibuka / dipilih.
// Hanya dipanggil saat user menekan tombol Generate (tidak ada polling).

const MAX_TEXT_LENGTH = 2000

export function getPostContext(request: GetPostContextRequest): GetPostContextResult {
  const { container, strategy } = findTargetPost(request.targetId)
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
      (post) =>
        extractActivityId(post) === wanted ||
        !!post.querySelector(`a[href*="${wanted}"]`),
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
  const found = Array.from(
    document.querySelectorAll<HTMLElement>(LINKEDIN_SELECTORS.postContainer),
  )
  return found.filter((post) => {
    // Buang elemen bersarang agar satu postingan tidak terhitung berkali-kali.
    const parentPost = post.parentElement?.closest(LINKEDIN_SELECTORS.postContainer)
    return !parentPost
  })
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
    // Abaikan teks komentar dan tombol.
    if (el.closest('.comments-comment-box, .comments-comment-item, .comments-comment-texteditor')) {
      continue
    }
    if (el.closest('button, [role="button"]')) continue
    const text = cleanText(el.innerText || el.textContent || '')
    if (text) return text
  }
  return ''
}

function extractAuthor(container: HTMLElement): string | undefined {
  const el = container.querySelector<HTMLElement>(LINKEDIN_SELECTORS.postAuthor)
  if (!el) return undefined
  const line = (el.innerText || el.textContent || '')
    .split('\n')
    .map((part) => part.trim())
    .find((part) => part.length > 0)
  return line ? line.slice(0, 80) : undefined
}

function cleanText(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
