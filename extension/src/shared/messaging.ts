import type { ContentRequest, ContentResponse } from './types'

export const WHATSAPP_URL_PATTERN = 'https://web.whatsapp.com/*'

export async function findWhatsAppTab(): Promise<chrome.tabs.Tab> {
  const tabs = await chrome.tabs.query({ url: WHATSAPP_URL_PATTERN })
  const tab = tabs.find((t) => t.id !== undefined)
  if (!tab) {
    throw new Error('Tab WhatsApp Web tidak ditemukan. Buka https://web.whatsapp.com lalu coba lagi.')
  }
  return tab
}

export async function sendToWhatsApp<T>(request: ContentRequest): Promise<T> {
  const tab = await findWhatsAppTab()
  let response: ContentResponse<T> | undefined
  try {
    response = await chrome.tabs.sendMessage(tab.id as number, request)
  } catch {
    throw new Error(
      'Content script tidak merespons. Muat ulang tab WhatsApp Web setelah extension di-reload.',
    )
  }
  if (!response) throw new Error('Tidak ada respons dari halaman WhatsApp Web.')
  if (!response.ok) throw new Error(response.error)
  return response.data
}
