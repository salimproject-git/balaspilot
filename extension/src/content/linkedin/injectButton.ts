import { insertIntoElement } from '../shared/dom'
import type {
  ContentResponse,
  GenerateCommentRequest,
  GenerateResponse,
  TargetSelectedMessage,
} from '../../shared/types'
import { getPostContextForEditor } from './getPostContext'
import { LINKEDIN_SELECTORS } from './selectors'
import { extractActivityId, setSelectedTargetId } from './target'

// Tombol inline "BalasPilot" di area komentar LinkedIn.
// Disuntik hanya saat user memfokuskan kolom komentar (event focusin), bukan polling.
// Saat tombol diklik: baca postingan pemilik kolom komentar -> minta draft ke
// background (webhook n8n) -> tampilkan 2 draft -> klik draft = masukkan ke
// kolom komentar. TIDAK pernah mengirim komentar (Aturan Keras #1).

const PANEL_ATTR = 'data-bp-inline-panel'
const MAX_SUGGESTIONS = 2
const MAX_MOUNT_CLIMB = 6

let activePanel: { editor: HTMLElement; root: HTMLElement } | null = null

export function installCommentButton(): void {
  document.addEventListener('focusin', onFocusIn, true)
}

function onFocusIn(event: FocusEvent): void {
  const target = event.target
  if (!(target instanceof HTMLElement)) return

  const editor = target.closest<HTMLElement>(LINKEDIN_SELECTORS.commentEditor)
  if (!editor || !isCommentEditor(editor)) return

  if (activePanel && activePanel.editor === editor && activePanel.root.isConnected) return
  if (activePanel?.root.isConnected) activePanel.root.remove()

  const root = createPanel(editor)
  mountAfterComposer(editor, root)
  activePanel = { editor, root }
}

/** UI 2026: aria-label "Text editor for creating comment"; legacy lewat commentBox. */
function isCommentEditor(el: HTMLElement): boolean {
  const label = `${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('data-placeholder') ?? ''}`
  if (/comment|komentar/i.test(label)) return true
  return !!el.closest(LINKEDIN_SELECTORS.commentBox)
}

/** Cari pembungkus komposer paling rapat lalu sisipkan panel setelahnya. */
function mountAfterComposer(editor: HTMLElement, panel: HTMLElement): void {
  const box = editor.closest<HTMLElement>(LINKEDIN_SELECTORS.commentBox)
  if (box && box.parentElement) {
    box.after(panel)
    return
  }

  // UI 2026: sisipkan tepat di bawah baris komposer (leluhur yang memuat tombol submit).
  let scope: HTMLElement | null = editor.parentElement
  for (let depth = 0; depth < 8 && scope; depth += 1) {
    if (scope.matches('[role="listitem"]')) break
    if (scope.querySelector(LINKEDIN_SELECTORS.submitButton)) {
      scope.after(panel)
      return
    }
    scope = scope.parentElement
  }

  let mount: HTMLElement = editor
  for (let depth = 0; depth < MAX_MOUNT_CLIMB; depth += 1) {
    const parent = mount.parentElement
    if (!parent || parent === document.body) break
    if (parent.children.length > 1) break
    mount = parent
  }
  mount.after(panel)
}

function createPanel(editor: HTMLElement): HTMLElement {
  const root = document.createElement('div')
  root.setAttribute(PANEL_ATTR, 'true')
  root.style.cssText = [
    'display:block',
    'margin:6px 0 8px',
    'padding:8px',
    'border:1px solid #a7f3d0',
    'border-radius:10px',
    'background:#ffffff',
    'font:12px/1.5 system-ui,-apple-system,sans-serif',
    'color:#0f172a',
    'max-width:560px',
  ].join(';')

  const header = document.createElement('div')
  header.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap'

  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = 'BalasPilot'
  button.title = 'Buat draft komentar dari postingan ini'
  button.style.cssText = [
    'padding:3px 12px',
    'border:1px solid #059669',
    'border-radius:999px',
    'background:#ecfdf5',
    'color:#047857',
    'font:600 11px system-ui,sans-serif',
    'cursor:pointer',
  ].join(';')

  const status = document.createElement('span')
  status.style.cssText = 'font-size:11px;color:#64748b'

  header.append(button, status)

  const body = document.createElement('div')
  body.style.cssText = 'display:none;flex-direction:column;gap:6px;margin-top:8px'

  root.append(header, body)

  button.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    void generate(editor, button, status, body)
  })

  return root
}

async function generate(
  editor: HTMLElement,
  button: HTMLButtonElement,
  status: HTMLSpanElement,
  body: HTMLDivElement,
): Promise<void> {
  button.disabled = true
  button.textContent = 'Menyusun…'
  status.textContent = ''
  status.style.color = '#64748b'
  body.style.display = 'none'
  body.replaceChildren()

  try {
    const { post } = getPostContextForEditor(editor)

    const targetId = extractActivityId(editor)
    if (targetId) {
      setSelectedTargetId(targetId)
      notifyTargetSelected(targetId)
    }

    const message: GenerateCommentRequest = {
      type: 'BP_GENERATE_COMMENT',
      post,
      tone: 'friendly',
    }
    let response: ContentResponse<GenerateResponse> | undefined
    try {
      response = (await chrome.runtime.sendMessage(message)) as ContentResponse<GenerateResponse>
    } catch {
      throw new Error('Tidak bisa menghubungi background extension. Muat ulang halaman lalu coba lagi.')
    }
    if (!response) {
      throw new Error('Background extension tidak merespons. Muat ulang halaman lalu coba lagi.')
    }
    if (!response.ok) throw new Error(response.error)

    const { suggestions, missing_info: missingInfo } = response.data
    const items = suggestions.slice(0, MAX_SUGGESTIONS)

    if (missingInfo.length > 0) {
      const warn = document.createElement('div')
      warn.textContent = `Perlu dikonfirmasi dulu: ${missingInfo.join('; ')}`
      warn.style.cssText = [
        'padding:6px 8px',
        'border:1px solid #fde68a',
        'border-radius:8px',
        'background:#fffbeb',
        'color:#92400e',
        'font-size:11px',
      ].join(';')
      body.append(warn)
    }

    items.forEach((s, index) => {
      const item = document.createElement('button')
      item.type = 'button'
      item.title = 'Klik untuk memasukkan draft ini ke kolom komentar (tidak mengirim)'
      item.style.cssText = [
        'display:block',
        'width:100%',
        'text-align:left',
        'padding:8px 10px',
        'border:1px solid #e2e8f0',
        'border-radius:8px',
        'background:#ffffff',
        'color:#334155',
        'font:12px/1.5 system-ui,-apple-system,sans-serif',
        'white-space:pre-wrap',
        'cursor:pointer',
      ].join(';')

      const label = document.createElement('span')
      label.textContent = `Variasi ${index + 1}`
      label.style.cssText =
        'display:block;margin-bottom:4px;font-size:10px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#94a3b8'

      const text = document.createElement('span')
      text.textContent = s.text

      item.append(label, text)
      item.addEventListener('click', (e) => {
        e.preventDefault()
        e.stopPropagation()
        void applyDraft(editor, s.text, item, body, status)
      })
      body.append(item)
    })

    body.style.display = 'flex'
    status.textContent = 'Pilih draft untuk dimasukkan (tidak terkirim otomatis).'
  } catch (e) {
    const errorBox = document.createElement('div')
    errorBox.textContent = e instanceof Error ? e.message : 'Gagal membuat draft komentar.'
    errorBox.style.cssText = [
      'padding:6px 8px',
      'border:1px solid #fecdd3',
      'border-radius:8px',
      'background:#fff1f2',
      'color:#be123c',
      'font-size:11px',
    ].join(';')
    body.append(errorBox)
    body.style.display = 'flex'
  } finally {
    button.disabled = false
    button.textContent = 'BalasPilot'
  }
}

async function applyDraft(
  editor: HTMLElement,
  text: string,
  item: HTMLButtonElement,
  body: HTMLDivElement,
  status: HTMLSpanElement,
): Promise<void> {
  try {
    await insertIntoElement(
      editor,
      text,
      'Teks tidak terdeteksi di kolom komentar LinkedIn. Klik kolom komentar lalu coba lagi.',
    )
    body.querySelectorAll<HTMLButtonElement>('button').forEach((el) => {
      el.style.borderColor = '#e2e8f0'
      el.style.background = '#ffffff'
    })
    item.style.borderColor = '#10b981'
    item.style.background = '#ecfdf5'
    status.textContent = 'Draft dimasukkan. Periksa lalu kirim lewat tombol Post LinkedIn.'
    status.style.color = '#047857'
  } catch (e) {
    status.textContent = e instanceof Error ? e.message : 'Gagal memasukkan draft.'
    status.style.color = '#be123c'
  }
}

async function notifyTargetSelected(targetId: string): Promise<void> {
  const message: TargetSelectedMessage = {
    type: 'BP_TARGET_SELECTED',
    platform: 'linkedin',
    targetId,
  }
  try {
    await chrome.runtime.sendMessage(message)
  } catch {
    // Side panel belum terbuka — abaikan.
  }
}
