import { isVisible, normalize } from '../shared/dom'
import type { GetPostContextRequest, GetPostContextResult } from '../../shared/types'
import { THREADS_SELECTORS, THREADS_UI_TEXT } from './selectors'

// Baca teks postingan Threads yang sedang dibuka.
// Hanya dipanggil saat user menekan tombol Generate (tidak ada polling).

const MAX_TEXT_LENGTH = 2000
const TIME_PATTERN = /^\d+\s*(s|m|h|d|w|mo|y)$/i

export function getPostContext(request: GetPostContextRequest): GetPostContextResult {
  const { container, strategy } = findTargetPost(request.targetId)
  const text = extractPostText(container)
  if (!text) {
    throw new Error(
      'Teks postingan Threads tidak terbaca. Pastikan postingan sudah terbuka dan sudah selesai dimuat.',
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
    throw new Error('Tidak ada postingan Threads yang terbaca. Buka satu thread dulu.')
  }

  const wanted = targetId ?? postIdFromUrl()
  if (wanted) {
    const match = posts.find((post) =>
      post.querySelector(`${THREADS_SELECTORS.postPermalink}[href*="${wanted}"]`),
    )
    if (match) return { container: match, strategy: `permalink:${wanted}` }
  }

  // Feed: pilih postingan paling atas yang terlihat di viewport.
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

/** Kumpulkan pembungkus postingan tanpa duplikat (buang yang bersarang). */
function collectPosts(): HTMLElement[] {
  const found = Array.from(
    document.querySelectorAll<HTMLElement>(THREADS_SELECTORS.postContainer),
  )
  const unique = found.filter(
    (post) => !post.parentElement?.closest(THREADS_SELECTORS.postContainer),
  )
  if (unique.length > 0) return unique

  // Fallback: turunkan kontainer dari tautan permanen /@user/post/<id>.
  const derived: HTMLElement[] = []
  for (const link of Array.from(
    document.querySelectorAll<HTMLAnchorElement>(THREADS_SELECTORS.postPermalink),
  )) {
    let el: HTMLElement | null = link.parentElement
    for (let depth = 0; depth < 10 && el; depth += 1) {
      if (el.querySelector(THREADS_SELECTORS.textBlock)) {
        if (!derived.includes(el)) derived.push(el)
        break
      }
      el = el.parentElement
    }
  }
  return derived
}

function postIdFromUrl(): string | null {
  const match = window.location.pathname.match(/\/post\/([A-Za-z0-9_-]+)/)
  return match ? match[1] : null
}

function extractPostText(container: HTMLElement): string {
  const parts: string[] = []
  for (const el of Array.from(
    container.querySelectorAll<HTMLElement>(THREADS_SELECTORS.textBlock),
  )) {
    // Teks UI dan tautan (username, waktu, tombol) bukan isi postingan.
    if (el.closest('a, button, [role="button"], time, [aria-hidden="true"]')) continue
    // Ambil hanya blok terdalam agar isi tidak terhitung dua kali.
    if (el.querySelector(THREADS_SELECTORS.textBlock)) continue

    const text = normalize(el.textContent ?? '')
    if (text.length < 2) continue
    if (TIME_PATTERN.test(text)) continue
    if (THREADS_UI_TEXT.has(text)) continue
    if (parts[parts.length - 1] === text) continue
    parts.push(text)
  }
  return parts.join('\n').trim()
}

function extractAuthor(container: HTMLElement): string | undefined {
  const links = Array.from(
    container.querySelectorAll<HTMLAnchorElement>(THREADS_SELECTORS.profileLink),
  )
  for (const link of links) {
    if (link.getAttribute('href')?.includes('/post/')) continue
    const name = normalize(link.textContent ?? '')
    if (name && name.length <= 40 && /^[\w.]+$/.test(name)) return name
  }
  return undefined
}
