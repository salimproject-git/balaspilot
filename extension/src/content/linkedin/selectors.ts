// SATU-SATUNYA tempat selector LinkedIn didefinisikan.
// LinkedIn memakai atribut stabil yang bisa diandalkan: `data-urn` /
// `data-id` berisi urn activity, class BEM `update-components-*`, dan
// `comments-comment-box*` untuk area komentar.

export const LINKEDIN_SELECTORS = {
  /** Pembungkus satu postingan di feed / halaman post. */
  postContainer: 'div[data-urn], div[data-id^="urn:li:activity"], div.feed-shared-update-v2',

  /** Teks isi postingan (urut prioritas). */
  postText: [
    '[data-test-id="main-feed-activity-card__commentary"]',
    '.update-components-text',
    '.feed-shared-update-v2__description',
    '.feed-shared-inline-show-more-text',
  ].join(', '),

  /** Nama penulis postingan (urut prioritas). */
  postAuthor: [
    '[data-test-id="main-feed-activity-card__actor"] span[aria-hidden="true"]',
    '.update-components-actor__title span[aria-hidden="true"]',
    '.update-components-actor__name',
    '.update-components-actor',
  ].join(', '),

  /** Editor komentar. */
  commentEditor:
    'div[role="textbox"][contenteditable="true"], div.ql-editor[contenteditable="true"]',

  /** Pembungkus area komentar (membedakan dari kotak "Start a post"). */
  commentBox: '.comments-comment-box, .comments-comment-texteditor, .comments-comment-item',

  /** Tombol kirim komentar. */
  submitButton: [
    'button.comments-comment-box__submit-button',
    'button.comments-comment-box__submit-button--cr',
    'button[data-test-id="comment-submit-button"]',
    '.comments-comment-box__submit-button button',
  ].join(', '),
} as const
