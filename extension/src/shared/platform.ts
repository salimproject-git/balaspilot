import type { Platform } from './types'

export const PLATFORM_LABEL: Record<Platform, string> = {
  whatsapp: 'WhatsApp Web',
  threads: 'Threads',
  linkedin: 'LinkedIn',
}

/** Tebak platform dari URL tab aktif. Null = tab tidak didukung. */
export function detectPlatform(url?: string | null): Platform | null {
  if (!url) return null
  let host: string
  try {
    host = new URL(url).hostname
  } catch {
    return null
  }
  if (host === 'web.whatsapp.com') return 'whatsapp'
  if (host === 'threads.net' || host === 'www.threads.net') return 'threads'
  if (host === 'threads.com' || host === 'www.threads.com') return 'threads'
  if (host === 'linkedin.com' || host === 'www.linkedin.com') return 'linkedin'
  return null
}
