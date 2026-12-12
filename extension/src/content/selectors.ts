// SATU-SATUNYA tempat selector WhatsApp Web didefinisikan.
// Kalau WhatsApp berubah, cukup perbaiki file ini.
//
// Prinsip: utamakan atribut/ARIA yang relatif stabil (role, data-id,
// data-testid, data-pre-plain-text) dan hindari class CSS yang di-obfuscate
// (.x1n2onr6, .x1hx0egp, dst).

export const SELECTORS = {
  /** Panel chat yang sedang terbuka. Tidak ada = belum ada chat yang dibuka. */
  mainPanel: '#main',

  /** Satu baris pesan. */
  messageRow: 'div[role="row"]',

  /** Penanda baris adalah pesan. Catatan: di WhatsApp versi sekarang isinya
   *  hash (contoh "ACC604F2..."), TIDAK lagi berprefix "true_"/"false_",
   *  jadi tidak bisa dipakai menentukan arah pesan. */
  messageId: '[data-id]',

  /** Arah pesan: ekor bubble. tail-out = pesan kita, tail-in = pesan lawan.
   *  Tidak selalu ada (WhatsApp menyembunyikan ekor pada pesan berurutan). */
  tailOutgoing: '[data-testid="tail-out"]',
  tailIncoming: '[data-testid="tail-in"]',

  /** Kontainer bubble pesan. */
  bubbleContainer: '[data-testid="msg-container"]',

  /** Nama pengirim di header chat. */
  chatHeaderTitle: '#main header span[title], #main header [title]',

  /** Teks pesan yang bisa dipilih user. */
  messageText: 'span.selectable-text',

  /** Metadata waktu + pengirim, contoh: "[9:23 AM, 12/9/2026] Mario Telkomsel: ". */
  messageMeta: '[data-pre-plain-text]',

  /** Kolom ketik (composer) di footer chat. */
  composer: '#main footer div[contenteditable="true"][role="textbox"]',
  composerFallback: '#main footer div[contenteditable="true"]',

  /** Tombol kirim di footer chat (muncul saat composer berisi teks). */
  sendButton: '#main footer button[aria-label="Send"]',
  sendIcon: '#main footer [data-icon="send"]',
} as const

/** Elemen yang menandakan teks di dalamnya adalah kutipan/reply, bukan isi pesan. */
export const QUOTED_SELECTOR =
  '[data-testid="quoted-message"], [data-testid="quoted-message-container"], .quoted-mention'
