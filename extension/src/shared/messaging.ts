import { detectPlatform, PLATFORM_LABEL } from './platform'
import type { ContentRequest, ContentResponse, Platform } from './types'

export const WHATSAPP_URL_PATTERN = 'https://web.whatsapp.com/*'

/** Tab yang sedang aktif (dipakai untuk mode otomatis per platform). */
export async function getActiveTab(): Promise<chrome.tabs.Tab> {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
  const tab = tabs.find((t) => t.id !== undefined)
  if (!tab) {
    throw new Error('Tidak ada tab aktif yang bisa dijangkau.')
  }
  return tab
}

export async function getActivePlatform(): Promise<Platform | null> {
  const tab = await getActiveTab()
  return detectPlatform(tab.url)
}

/** Kirim request ke content script di tab aktif, apa pun platformnya. */
export async function sendToActiveTab<T>(request: ContentRequest): Promise<T> {
  const tab = await getActiveTab()
  const platform = detectPlatform(tab.url)
  if (!platform) {
    throw new Error(
      'Tab aktif bukan WhatsApp Web, Threads, atau LinkedIn. Buka salah satunya lalu coba lagi.',
    )
  }
  return sendToTab<T>(tab, platform, request)
}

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
  return sendToTab<T>(tab, 'whatsapp', request)
}

async function sendToTab<T>(
  tab: chrome.tabs.Tab,
  platform: Platform,
  request: ContentRequest,
): Promise<T> {
  let response: ContentResponse<T> | undefined
  try {
    response = await chrome.tabs.sendMessage(tab.id as number, request)
  } catch {
    throw new Error(
      `Content script tidak merespons. Muat ulang halaman ${PLATFORM_LABEL[platform]} setelah extension di-reload.`,
    )
  }
  if (!response) {
    throw new Error(`Tidak ada respons dari halaman ${PLATFORM_LABEL[platform]}.`)
  }
  if (!response.ok) throw new Error(response.error)
  return response.data
}
