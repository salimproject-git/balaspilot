import type { ContentResponse, GenerateFromPageRequest } from '../../shared/types'
import { getPostContextForEditor } from './getPostContext'
import { LINKEDIN_SELECTORS } from './selectors'
import { extractActivityId, setSelectedTargetId } from './target'

// Tombol inline "BalasPilot" di area komentar LinkedIn.
// Disuntik hanya saat user memfokuskan kolom komentar (event focusin), bukan polling.
// Saat tombol diklik: baca postingan pemilik kolom komentar -> minta background
// membuka side panel dan menampilkan draft di side panel. Pemilihan, edit, dan
// pemasukan/ pengiriman dilakukan dari side panel. TIDAK pernah mengirim otomatis.

const PANEL_ATTR = 'data-bp-inline-panel'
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
    'display:flex',
    'align-items:center',
    'gap:8px',
    'flex-wrap:wrap',
    'margin:6px 0 8px',
    'padding:6px 8px',
    'border:1px solid #a7f3d0',
    'border-radius:10px',
    'background:#ffffff',
    'font:12px/1.5 system-ui,-apple-system,sans-serif',
    'color:#0f172a',
    'max-width:560px',
  ].join(';')

  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = 'BalasPilot'
  button.title = 'Buat draft komentar di side panel dari postingan ini'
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

  root.append(button, status)

  button.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    void requestDraftInSidePanel(editor, button, status)
  })

  return root
}

async function requestDraftInSidePanel(
  editor: HTMLElement,
  button: HTMLButtonElement,
  status: HTMLSpanElement,
): Promise<void> {
  button.disabled = true
  button.textContent = 'Menyusun…'
  status.textContent = ''
  status.style.color = '#64748b'

  try {
    const { post } = getPostContextForEditor(editor)
    const targetId = extractActivityId(editor) ?? undefined
    if (targetId) setSelectedTargetId(targetId)

    const message: GenerateFromPageRequest = {
      type: 'BP_GENERATE_FROM_PAGE',
      post,
      targetId,
    }

    let response: ContentResponse<null> | undefined
    try {
      response = (await chrome.runtime.sendMessage(message)) as ContentResponse<null>
    } catch {
      throw new Error('Tidak bisa menghubungi background extension. Muat ulang halaman lalu coba lagi.')
    }
    if (!response) {
      throw new Error('Background extension tidak merespons. Muat ulang halaman lalu coba lagi.')
    }
    if (!response.ok) throw new Error(response.error)

    status.textContent = 'Draft tampil di side panel BalasPilot. Pilih dan edit dari sana.'
    status.style.color = '#047857'
  } catch (e) {
    status.textContent = e instanceof Error ? e.message : 'Gagal membuat draft komentar.'
    status.style.color = '#be123c'
  } finally {
    button.disabled = false
    button.textContent = 'BalasPilot'
  }
}
