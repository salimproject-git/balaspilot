# AGENTS.md — Aturan Proyek BalasPilot

BalasPilot = Chrome extension (Manifest V3) berupa Side Panel untuk membantu membalas chat
WhatsApp Web (WA Business, dipakai pribadi), membuat komentar di Threads, dan komentar/reply di
LinkedIn. Mode otomatis mengikuti tab aktif (WhatsApp/Threads/LinkedIn). AI hanya membuat
**DRAFT**. Manusia memilih, mengedit, lalu memutuskan: masukkan ke kolom ketik saja, atau kirim
lewat tombol kirim.

## ATURAN KERAS (tidak boleh dilanggar)

1. **Pengiriman hanya lewat aksi user.** Extension boleh memasukkan teks ke kolom ketik, dan
   boleh mengirim HANYA ketika user menekan tombol kirim (ikon) di side panel. Dilarang
   mengirim tanpa aksi user (mis. otomatis setelah Generate, setelah insert, atau dari latar
   belakang). Tombol "masukkan saja" tidak boleh mengirim.
2. **Dilarang library WhatsApp tidak resmi** (Baileys, whatsapp-web.js, dll.).
3. **Hanya aktif saat user memicu.** Tidak ada polling, tidak ada pembacaan chat/postingan di
   latar belakang. Baca konteks hanya saat tombol Generate diklik. Tombol kecil "BalasPilot" di
   kolom komentar LinkedIn hanya disuntik saat user memfokuskan kolom komentar (bukan observer
   atau timer); saat tombol itu diklik user, ia boleh menarik teks postingan dan meminta draft
   komentar yang ditampilkan di side panel. Pemilihan, edit, pemasukan, dan pengiriman tetap
   dilakukan dari side panel (tetap tidak boleh mengirim tanpa aksi user).
4. **Jangan simpan isi chat di mana pun.** Tidak ada database, tidak ada log isi pesan,
   tidak ada `chrome.storage` untuk chat. Stateless.
5. **Jangan taruh API key/token di repo.** Template di `.env.example`, `.env` masuk
   `.gitignore`. URL webhook + token n8n diisi user lewat halaman Settings dan disimpan di
   `chrome.storage.local`.
6. **Samarkan nomor telepon** dengan regex menjadi `[PHONE]` sebelum teks dikirim ke n8n.
7. **Di n8n: hanya boleh membuat workflow baru berprefix `BP - `.** Dilarang mengedit,
   menjalankan, mengaktifkan, atau menghapus workflow lain di instance user. Sebelum membuat,
   list workflow dulu untuk memastikan tidak ada nama bentrok.
8. **Jangan tambah Supabase, embedding, atau RAG.** Itu fase berikutnya. Jangan tambah
   dependensi di luar yang dibutuhkan.

## Stack

- Vite + React + TypeScript + Tailwind, Manifest V3, `chrome.sidePanel`.
- Content script terpisah per platform: `https://web.whatsapp.com/*`,
  `https://www.threads.net/*` (+ `threads.net`, `threads.com`), `https://www.linkedin.com/*`.
- Konfigurasi Vite multi-entry biasa (bukan `@crxjs/vite-plugin`) supaya build stabil dan
  tidak bergantung pada plugin beta; content script dibangun terpisah sebagai IIFE karena
  MV3 tidak mendukung ESM untuk `content_scripts`.

## Struktur

```
balaspilot/
├── extension/   # kode extension (dist/ = hasil build, load unpacked dari sini)
├── n8n/         # export JSON workflow + knowledge.md
├── eval/        # 10 contoh pertanyaan pelanggan + jawaban ideal (fase berikutnya)
├── AGENTS.md
└── README.md
```

## Kontrak API

Request (POST webhook, header `X-BP-Token`):

```json
{
  "platform": "whatsapp | threads | linkedin",
  "mode": "reply_dm | comment",
  "conversation_id": "conv_local",
  "tone": "friendly",
  "context": [{ "role": "customer", "message": "..." }, { "role": "admin", "message": "..." }],
  "post": { "author": "...", "text": "..." }
}
```

- `context` diisi untuk `reply_dm` (WhatsApp). `post` diisi untuk `comment` (Threads/LinkedIn).
- Workflow n8n memilih prompt DM vs komentar berdasarkan `mode`.

Response (sinkron):

```json
{
  "suggestions": [
    { "id": "s1", "tone": "friendly", "text": "..." },
    { "id": "s2", "tone": "professional", "text": "..." },
    { "id": "s3", "tone": "concise", "text": "..." }
  ],
  "intent": "pricing",
  "missing_info": ["..."],
  "status": "OK | PARTIAL | INSUFFICIENT"
}
```

- `missing_info` tidak kosong → tampilkan warning kuning.
- `INSUFFICIENT` → sarankan konfirmasi manual, jangan tampilkan jawaban mengarang fakta.

## Aturan UI/Perilaku

- Timeout request 30 detik, satu retry manual lewat tombol.
- Error yang ditangani: webhook mati, token salah, respons bukan JSON valid.
- Semua selector per platform dikumpulkan: WhatsApp di `extension/src/content/selectors.ts`,
  Threads di `extension/src/content/threads/selectors.ts`, LinkedIn di
  `extension/src/content/linkedin/selectors.ts`.
- Jika selector gagal: error jelas + fallback "Pakai teks yang saya seleksi" dan kolom paste manual.
