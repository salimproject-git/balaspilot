// Konfigurasi koneksi disimpan di chrome.storage.local (bukan di repo).
// Tidak ada isi chat yang disimpan di sini.

export interface Settings {
  webhookUrl: string
  token: string
  count: number
  /** Konteks jawaban dari user (siapa saya, bidang, gaya, hal yang boleh/tidak disebut). */
  context: string
}

const STORAGE_KEY = 'bp_settings'

export const DEFAULT_SETTINGS: Settings = {
  webhookUrl: 'https://n8n.mediaproject.my.id/webhook/bp-generate-reply',
  token: '',
  count: 10,
  context: '',
}

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(STORAGE_KEY)
  const value = (stored[STORAGE_KEY] ?? {}) as Partial<Settings>
  return {
    webhookUrl:
      typeof value.webhookUrl === 'string' ? value.webhookUrl : DEFAULT_SETTINGS.webhookUrl,
    token: typeof value.token === 'string' ? value.token : DEFAULT_SETTINGS.token,
    count:
      typeof value.count === 'number' && value.count > 0 ? value.count : DEFAULT_SETTINGS.count,
    context: typeof value.context === 'string' ? value.context : DEFAULT_SETTINGS.context,
  }
}

export async function saveSettings(next: Settings): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: next })
}
