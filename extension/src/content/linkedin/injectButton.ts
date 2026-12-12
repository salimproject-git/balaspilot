import type { TargetSelectedMessage } from '../../shared/types'
import { LINKEDIN_SELECTORS } from './selectors'
import { extractActivityId, setSelectedTargetId } from './target'

// Tombol kecil "BalasPilot" di area komentar LinkedIn.
// Disuntik hanya saat user membuka kolom komentar (event focusin), bukan polling.
// Tombol ini HANYA memilih target postingan — AI tetap baru berjalan ketika
// user menekan Generate di side panel.

const BUTTON_ATTR = 'data-bp-target-btn'

export function installCommentButton(): void {
  document.addEventListener('focusin', onFocusIn, true)
}

function onFocusIn(event: FocusEvent): void {
  const target = event.target
  if (!(target instanceof HTMLElement)) return
  if (!target.matches(LINKEDIN_SELECTORS.commentEditor)) return

  const box = target.closest<HTMLElement>(LINKEDIN_SELECTORS.commentBox)
  if (!box || box.querySelector(`[${BUTTON_ATTR}]`)) return

  const button = createButton()
  button.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    selectTarget(target, button)
  })
  target.after(button)
}

function createButton(): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute(BUTTON_ATTR, 'true')
  button.textContent = 'BalasPilot'
  button.title = 'Pilih postingan ini, lalu klik Generate di side panel BalasPilot'
  button.style.cssText = [
    'margin:4px 0 6px',
    'padding:2px 10px',
    'border:1px solid #059669',
    'border-radius:999px',
    'background:#ecfdf5',
    'color:#047857',
    'font:600 11px system-ui,sans-serif',
    'cursor:pointer',
  ].join(';')
  return button
}

async function selectTarget(editor: HTMLElement, button: HTMLButtonElement): Promise<void> {
  const targetId = extractActivityId(editor)
  if (!targetId) {
    button.textContent = 'Target tidak terbaca'
    return
  }

  setSelectedTargetId(targetId)
  document.querySelectorAll<HTMLElement>(`[${BUTTON_ATTR}]`).forEach((el) => {
    el.textContent = 'BalasPilot'
    el.style.borderColor = '#059669'
    el.style.background = '#ecfdf5'
  })
  button.textContent = '✓ Target dipilih'
  button.style.borderColor = '#047857'
  button.style.background = '#d1fae5'

  const message: TargetSelectedMessage = {
    type: 'BP_TARGET_SELECTED',
    platform: 'linkedin',
    targetId,
  }
  try {
    await chrome.runtime.sendMessage(message)
  } catch {
    // Side panel belum terbuka — target tetap tersimpan di memori tab ini.
  }
}
