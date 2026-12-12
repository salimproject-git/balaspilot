// Target postingan LinkedIn yang dipilih lewat tombol di area komentar.
// Hanya disimpan di memori tab (hilang saat halaman di-reload) — tidak pernah
// disimpan ke storage, sesuai aturan stateless.

let selectedTargetId: string | null = null

export function setSelectedTargetId(targetId: string | null): void {
  selectedTargetId = targetId
}

export function getSelectedTargetId(): string | null {
  return selectedTargetId
}

/** Ambil id activity dari sebuah elemen: urn:li:activity:<id> -> <id>. */
export function extractActivityId(el: Element | null): string | null {
  let current: Element | null = el
  for (let depth = 0; depth < 12 && current; depth += 1) {
    const urn = current.getAttribute('data-urn') ?? current.getAttribute('data-id') ?? ''
    const match = urn.match(/urn:li:activity:(\d+)/)
    if (match) return match[1]
    current = current.parentElement
  }
  return null
}
