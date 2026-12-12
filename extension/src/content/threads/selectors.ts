// SATU-SATUNYA tempat selector Threads (threads.net / threads.com) didefinisikan.
// Utamakan atribut yang relatif stabil: data-pressable-container, href berisi
// /post/, dan dir="auto". Hindari class CSS yang di-obfuscate.

export const THREADS_SELECTORS = {
  /** Pembungkus satu postingan (dipakai Threads untuk area yang bisa diklik). */
  postContainer: '[data-pressable-container="true"]',

  /** Tautan permanen postingan: /@user/post/<id>. */
  postPermalink: 'a[href*="/post/"]',

  /** Tautan profil: /@user (tanpa /post/). */
  profileLink: 'a[href^="/@"]',

  /** Blok teks (judul, isi postingan, waktu, dsb). Difilter lagi saat ekstraksi. */
  textBlock: '[dir="auto"]',

  /** Kolom tulis balasan. */
  composer: 'div[contenteditable="true"][role="textbox"]',
  composerFallback: 'div[contenteditable="true"]',

  /** Tombol kirim balasan ("Post"). */
  postButton: 'div[role="button"], button',
} as const

/** Teks antarmuka Threads yang bukan isi postingan. */
export const THREADS_UI_TEXT = new Set([
  'Translate',
  'See more',
  'See translation',
  'Follow',
  'Following',
  'Like',
  'Unlike',
  'Reply',
  'Repost',
  'Share',
  'Post',
  'Edit',
  'More',
  'Verified',
  'Activity',
  'Threads',
  'Log in',
  'Sign up',
])
