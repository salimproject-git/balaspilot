# BalasPilot

Chrome extension (Manifest V3) berupa Side Panel yang membantu membalas chat **WhatsApp Web**,
membuat komentar di **Threads**, dan komentar/reply di **LinkedIn**. AI hanya membuat **draft**;
kamu yang memilih dan mengedit, lalu memilih tombol ikon panah (masukkan ke kolom ketik tanpa
kirim) atau ikon pesawat (langsung kirim). Pengiriman hanya terjadi saat kamu menekan tombol
kirim. Tidak ada library WhatsApp tidak resmi, tidak ada penyimpanan isi chat/postingan.

Mode **otomatis mengikuti tab aktif**: cukup buka tab WhatsApp Web, Threads, atau LinkedIn, dan
side panel menyesuaikan diri (Generate Reply vs Generate Komentar). Tidak perlu tab terpisah di
extension.

Aturan lengkap ada di [AGENTS.md](./AGENTS.md).

## Status

| Tahap | Isi | Status |
| --- | --- | --- |
| 1 | Scaffold + side panel dengan mock (tanpa n8n) | selesai |
| 2 | Content script `getMessages` + `insertText` | selesai (perlu tes manual di WA Web) |
| 3 | Workflow n8n "BP - Generate Reply" | selesai (aktif, 2 variasi) |
| 4 | Sambung webhook, error handling, Settings, masking nomor | selesai |
| 5 | Threads + LinkedIn (mode otomatis per tab, tombol target di komentar LinkedIn) | selesai (perlu tes manual) |
| 6 | Review akhir | belum |

Side panel sudah memanggil webhook n8n: baca pesan terakhir dari chat → samarkan nomor telepon →
POST ke webhook dengan header `X-BP-Token` (timeout 30 detik). Konfigurasi URL/token disimpan di
`chrome.storage.local` lewat bagian **Pengaturan koneksi n8n** (tidak ada di repo).

## Instalasi (load unpacked)

Prasyarat: Node.js 20+ dan Chrome 116+.

```bash
cd extension
npm install
npm run build
```

1. Buka `chrome://extensions`.
2. Aktifkan **Developer mode** (kanan atas).
3. Klik **Load unpacked**, pilih folder `extension/dist`.
4. Klik ikon BalasPilot di toolbar → side panel terbuka.

> Setelah mengubah kode: jalankan `npm run build` lalu klik **Reload** di `chrome://extensions`.

## Tes tahap 4 — generate dari n8n

Persiapan: `npm run build`, reload extension, reload tab WhatsApp Web, buka satu chat.

1. Buka panel → **Pengaturan koneksi n8n** → isi URL webhook
   (`https://n8n.mediaproject.my.id/webhook/bp-generate-reply`), token yang sama dengan node
   `Config Token` di workflow, jumlah pesan konteks (default 10) → **Simpan**.
2. Pilih tone → klik **Generate Reply**.
   - Harapan: status (`OK`/`PARTIAL`/`INSUFFICIENT`) + 2 variasi draft dari DeepSeek.
   - Error yang ditangani: token belum diisi, webhook mati/tidak merespons 30 detik, 401 token
     salah, respons bukan JSON valid, selector chat gagal.
3. Pilih variasi → edit di textarea → pilih aksi:
   - **Ikon panah** (abu-abu): masukkan teks ke kolom ketik tanpa mengirim.
   - **Ikon pesawat** (hijau): masukkan teks lalu langsung kirim. Cek dulu draftnya!

## Tes Threads & LinkedIn

Persiapan sama: `npm run build`, reload extension, lalu reload tab Threads/LinkedIn. Webhook,
token, dan jumlah konteks memakai pengaturan yang sama.

**Threads**
1. Buka satu thread (klik postingan hingga halaman `/post/...` terbuka).
2. Buka side panel → badge platform harus **Threads**, tombol jadi **Generate Komentar**.
3. Klik **Generate Komentar** → harapan: 2 variasi komentar sesuai isi postingan.
4. Pilih variasi → edit → **ikon panah** (masukkan saja) atau **ikon pesawat** (kirim).

**LinkedIn**
1. Buka feed/postingan. Klik tombol **Comment** pada postingan agar kolom komentar terbuka.
2. Fokuskan kolom komentar → tombol **BalasPilot** muncul di bawahnya → klik. Tombol ini menarik
   teks postingan itu, lalu side panel terbuka otomatis dan menampilkan 2 variasi draft.
3. Pilih variasi dan edit dari side panel, lalu **ikon panah** (masukkan ke kolom komentar)
   atau **ikon pesawat** (kirim). Tidak ada yang terkirim otomatis.
4. Alternatif lewat side panel: fokuskan kolom komentar tetap menandai postingan itu sebagai
   target (**target dipilih**), lalu klik **Generate Komentar** di panel.

Draft otomatis mengikuti bahasa sumber: postingan/pesan berbahasa Inggris dijawab dalam bahasa
Inggris, berbahasa Indonesia dijawab dalam bahasa Indonesia.

Jika selector gagal, panel menampilkan error jelas; salin draft manual dari panel sebagai
fallback. Untuk diagnosis, buka **Debug content script → Baca postingan** (menampilkan
`strategy`, author, cuplikan teks).

## Tes tahap 1–2 (arsip)

Persiapan: `npm run build`, reload extension di `chrome://extensions`, lalu **reload tab**
`https://web.whatsapp.com` (content script hanya ter-inject saat halaman dimuat).

1. Buka satu chat yang punya minimal 5 pesan bolak-balik (ada pesan kamu dan pesan customer).
2. Buka side panel → buka bagian **Debug content script**.
3. Klik **Baca pesan** (jumlah default 10).
   - Harapan: muncul `rows=… skipped=… strategy=selectable-text`, lalu daftar pesan urut
     kronologis dengan badge `customer` (pesan masuk, kiri) dan `admin` (pesan keluar, kanan).
   - Cek: pesan terakhir di panel = pesan terakhir di chat; tidak ada teks kutipan/reply yang
     ikut terbaca sebagai pesan terpisah.
4. Klik **Tes masukkan teks**.
   - Harapan: teks "Halo, ini tes BalasPilot…" muncul di kolom ketik, caret di akhir, dan
     **tidak terkirim** (jangan tekan Enter; hapus manual dengan Ctrl+A lalu Backspace).
   - Pastikan indikator "mengetik" sempat muncul — artinya WhatsApp menerima input sebagai draft.

### Jika gagal, laporkan ini
- Langkah yang gagal (Baca pesan / Tes masukkan teks) dan pesan error yang muncul di panel.
- Angka `rows`, `skipped`, `strategy` bila panel menampilkan meta.
- Apakah chat benar-benar terbuka di tab aktif saat tombol diklik.
- Untuk `insertText`: apakah teks tidak muncul sama sekali, atau muncul tapi terkirim?
- Screenshot side panel + chat (boleh disensor), dan versi WhatsApp Web bila terlihat.
- Jangan tempel isi chat lengkap ke issue/log; cukup 1–2 pesan contoh yang sudah disensor.

Penyebab tersering: tab WA Web belum di-reload setelah extension di-reload (content script
tidak ada), atau chat belum dibuka sehingga `#main` kosong.

## Struktur

```
extension/
├── public/manifest.json        # MV3 manifest (3 content_scripts, di-copy ke dist/)
├── sidepanel.html              # entry HTML side panel
├── vite.config.ts              # build side panel + background (ESM)
├── scripts/build-content.mjs   # build 3 content script IIFE berurutan
└── src/
    ├── background/background.ts   # klik ikon → buka side panel
    ├── content/
    │   ├── whatsapp.ts            # entry content script WhatsApp
    │   ├── threads.ts             # entry content script Threads
    │   ├── linkedin.ts            # entry content script LinkedIn
    │   ├── shared/router.ts       # router pesan bersama (semua platform)
    │   ├── shared/dom.ts          # helper insert/verifikasi teks contenteditable
    │   ├── selectors.ts           # selector WhatsApp
    │   ├── getMessages.ts         # baca n pesan terakhir + role (WA)
    │   ├── insertText.ts          # masukkan teks ke composer WA (tanpa kirim)
    │   ├── sendMessage.ts         # insert + klik kirim WA (aksi user)
    │   ├── threads/               # selectors, getPostContext, reply (insert/send)
    │   └── linkedin/              # selectors, target, getPostContext, comment, injectButton
    ├── shared/types.ts            # tipe + kontrak API + protokol pesan
    ├── shared/platform.ts         # deteksi platform dari URL + label
    ├── shared/messaging.ts        # helper chrome.tabs messaging
    ├── shared/settings.ts         # URL/token/jumlah pesan di chrome.storage.local
    ├── shared/webhook.ts          # fetch ke n8n + timeout 30 s + validasi respons
    ├── utils/phoneMask.ts         # samarkan nomor telepon → [PHONE]
    └── sidepanel/                 # React UI + DebugPanel + SettingsPanel
n8n/       # workflow export (bp-generate-reply.json) + knowledge.md
eval/      # nanti: 10 contoh pertanyaan + jawaban ideal
```

## Keputusan & asumsi

- **Tanpa `@crxjs/vite-plugin`**: konfigurasi multi-entry Vite biasa lebih sederhana dan
  stabil (tidak bergantung plugin beta), dan content script tetap bisa dibangun terpisah
  sebagai IIFE.
- **Permission `https://*/*` + `http://*/*`** dibutuhkan karena URL webhook n8n diisi user
  dan bisa berupa domain apa pun (termasuk `http://localhost` saat tes). Extension hanya
  melakukan `fetch` ke URL webhook yang tersimpan di Settings.
- **`conversation_id: "conv_local"`** dipakai sebagai nilai default sementara; belum ada
  identitas percakapan yang disimpan (stateless).
- Icon extension memakai ikon default Chrome sampai ada aset desain.
- `eval/` belum dibuat; diisi pada tahap berikutnya.
