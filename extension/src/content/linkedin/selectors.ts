// SATU-SATUNYA tempat selector LinkedIn didefinisikan.
// LinkedIn (UI 2026) memakai class yang di-hash, jadi selector utama memakai
// atribut stabil: `role="listitem"`, `aria-label`, `data-testid`, dan
// `data-sdui-anchor-id`. Selector class lama (BEM) dipertahankan sebagai fallback.

export const LINKEDIN_SELECTORS = {
  /** Kontrol "Comment" pada kartu postingan (tombol di feed, tautan di halaman profil). */
  commentControl: '[aria-label="Comment"], [aria-label^="Comment on"]',

  /** Tombol menu postingan berisi nama penulis: "Open control menu for post by <nama>". */
  postMenu: '[aria-label^="Open control menu for post by "]',

  /** Pembungkus satu postingan (UI 2026 + fallback legacy). */
  postContainer: [
    '[data-testid="mainFeed"] [role="listitem"]',
    'div[data-urn*="urn:li:activity"]',
    'div[data-id^="urn:li:activity"]',
    'div.feed-shared-update-v2',
    '[data-testid="main-feed-activity-card"]',
  ].join(', '),

  /** Teks isi postingan (UI 2026 dulu, lalu fallback legacy). */
  postText: [
    '[data-testid="expandable-text-box"]',
    '[data-test-id="main-feed-activity-card__commentary"]',
    '.update-components-text',
    '.feed-shared-update-v2__description',
    '.feed-shared-inline-show-more-text',
  ].join(', '),

  /** Nama penulis postingan (fallback legacy; UI 2026 dibaca dari postMenu). */
  postAuthor: [
    '.update-components-actor__title span[aria-hidden="true"]',
    '.update-components-actor__name',
    '.update-components-actor',
  ].join(', '),

  /** Editor komentar. Generic textbox disaring lagi lewat isCommentEditor(). */
  commentEditor: [
    'div[role="textbox"][aria-label*="comment" i]',
    'div[role="textbox"][aria-label*="komentar" i]',
    'div[role="textbox"][contenteditable="true"]',
    'div.ql-editor[contenteditable="true"]',
  ].join(', '),

  /** Pembungkus area komentar (fallback legacy; UI 2026 dicari secara struktural). */
  commentBox: '.comments-comment-box, .comments-comment-texteditor, .comments-comment-item',

  /** Tombol kirim komentar. */
  submitButton: [
    'button[type="submit"]',
    'button.comments-comment-box__submit-button',
    'button.comments-comment-box__submit-button--cr',
    'button[data-test-id="comment-submit-button"]',
    '.comments-comment-box__submit-button button',
  ].join(', '),
} as const
