import type {
  ContentRequest,
  ContentResponse,
  GetMessagesResult,
  GetPostContextRequest,
  GetPostContextResult,
} from '../../shared/types'

export interface ContentHandlers {
  getMessages?: (count: number) => GetMessagesResult
  getPostContext?: (request: GetPostContextRequest) => GetPostContextResult
  insertText: (text: string) => Promise<void>
  sendText: (text: string) => Promise<void>
}

/**
 * Router pesan bersama untuk semua content script.
 * Content script hanya aktif saat side panel mengirim request — tidak ada polling.
 */
export function registerContentHandlers(handlers: ContentHandlers): void {
  chrome.runtime.onMessage.addListener(
    (
      request: ContentRequest,
      _sender,
      sendResponse: (response: ContentResponse<unknown>) => void,
    ) => {
      if (request?.type === 'BP_GET_MESSAGES') {
        try {
          if (!handlers.getMessages) throw new Error('Membaca pesan tidak didukung di halaman ini.')
          sendResponse({ ok: true, data: handlers.getMessages(request.count) })
        } catch (e) {
          sendResponse({ ok: false, error: toMessage(e) })
        }
        return
      }

      if (request?.type === 'BP_GET_POST_CONTEXT') {
        try {
          if (!handlers.getPostContext) {
            throw new Error('Membaca postingan tidak didukung di halaman ini.')
          }
          sendResponse({ ok: true, data: handlers.getPostContext(request) })
        } catch (e) {
          sendResponse({ ok: false, error: toMessage(e) })
        }
        return
      }

      if (request?.type === 'BP_INSERT_TEXT') {
        handlers
          .insertText(request.text)
          .then(() => sendResponse({ ok: true, data: null }))
          .catch((e) => sendResponse({ ok: false, error: toMessage(e) }))
        return true // respons dikirim asinkron
      }

      if (request?.type === 'BP_SEND_TEXT') {
        handlers
          .sendText(request.text)
          .then(() => sendResponse({ ok: true, data: null }))
          .catch((e) => sendResponse({ ok: false, error: toMessage(e) }))
        return true // respons dikirim asinkron
      }
    },
  )
}

function toMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Terjadi kesalahan di halaman.'
}
