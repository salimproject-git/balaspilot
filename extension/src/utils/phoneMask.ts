// Aturan keras #6: samarkan nomor telepon sebelum teks dikirim ke n8n.

const PHONE_PATTERN = /(?:\+?62|0)8[0-9]{7,12}/g

export function maskPhones(text: string): string {
  return text.replace(PHONE_PATTERN, '[PHONE]')
}
