import { insertText } from './insertText'
import { SELECTORS } from './selectors'

// Kirim teks: masukkan ke composer lalu klik tombol kirim WhatsApp.
// HANYA dipanggil saat user menekan tombol kirim di side panel (Aturan Keras #1).

const BUTTON_ATTEMPTS = 10
const BUTTON_INTERVAL_MS = 100

export async function sendText(text: string): Promise<void> {
  await insertText(text)

  const button = await waitForSendButton()
  if (!button) {
    throw new Error(
      'Tombol kirim WhatsApp tidak ditemukan. Pastikan chat sudah terbuka dan teks sudah ada di kolom ketik.',
    )
  }

  button.click()

  // Tunggu composer kembali kosong (tombol kirim berganti ikon) sebagai bukti terkirim.
  for (let i = 0; i < 20; i += 1) {
    await sleep(100)
    if (!findSendButton()) return
  }
  throw new Error(
    'Tombol kirim sudah ditekan tetapi teks masih ada di kolom chat. Periksa WhatsApp dan kirim manual bila perlu.',
  )
}

function findSendButton(): HTMLElement | null {
  const button = document.querySelector<HTMLElement>(SELECTORS.sendButton)
  if (button) return button
  const icon = document.querySelector<HTMLElement>(SELECTORS.sendIcon)
  return icon?.closest<HTMLElement>('button, [role="button"]') ?? null
}

async function waitForSendButton(): Promise<HTMLElement | null> {
  for (let i = 0; i < BUTTON_ATTEMPTS; i += 1) {
    const button = findSendButton()
    if (button) return button
    await sleep(BUTTON_INTERVAL_MS)
  }
  return null
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
