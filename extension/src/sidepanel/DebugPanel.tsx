import { useState } from 'react'
import { sendToActiveTab } from '../shared/messaging'
import type { GetMessagesResult, GetPostContextResult } from '../shared/types'

// Panel debug untuk mengecek ekstraksi pesan/postingan dan insertText
// di tab aktif (WhatsApp / Threads / LinkedIn).
// Tidak mengirim apa pun dan tidak menyimpan isi chat.

const TEST_TEXT = 'Halo, ini tes BalasPilot. Ini draft, jangan dikirim.'

export default function DebugPanel() {
  const [count, setCount] = useState(10)
  const [result, setResult] = useState<GetMessagesResult | null>(null)
  const [post, setPost] = useState<GetPostContextResult | null>(null)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function readMessages() {
    setBusy(true)
    setNotice(null)
    try {
      const data = await sendToActiveTab<GetMessagesResult>({ type: 'BP_GET_MESSAGES', count })
      setResult(data)
      setPost(null)
    } catch (e) {
      setResult(null)
      setNotice({ ok: false, text: e instanceof Error ? e.message : 'Gagal membaca pesan.' })
    } finally {
      setBusy(false)
    }
  }

  async function readPost() {
    setBusy(true)
    setNotice(null)
    try {
      const data = await sendToActiveTab<GetPostContextResult>({
        type: 'BP_GET_POST_CONTEXT',
        count,
      })
      setPost(data)
      setResult(null)
    } catch (e) {
      setPost(null)
      setNotice({ ok: false, text: e instanceof Error ? e.message : 'Gagal membaca postingan.' })
    } finally {
      setBusy(false)
    }
  }

  async function tryInsert() {
    setBusy(true)
    setNotice(null)
    try {
      await sendToActiveTab<null>({ type: 'BP_INSERT_TEXT', text: TEST_TEXT })
      setNotice({ ok: true, text: 'Teks tes berhasil masuk ke kolom tulis. Jangan kirim.' })
    } catch (e) {
      setNotice({ ok: false, text: e instanceof Error ? e.message : 'Gagal memasukkan teks.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-md border border-slate-300 bg-white p-2 text-xs">
      <h2 className="mb-2 text-[11px] font-semibold text-slate-600">Debug content script</h2>

      <div className="flex items-end gap-2">
        <label className="flex flex-col gap-1 text-[10px] text-slate-500">
          Jumlah pesan
          <input
            type="number"
            min={1}
            max={30}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-16 rounded border border-slate-300 px-2 py-1 text-xs"
          />
        </label>
        <button
          type="button"
          onClick={readMessages}
          disabled={busy}
          className="rounded border border-slate-400 px-2 py-1 text-[11px] font-medium hover:bg-slate-50 disabled:opacity-50"
        >
          Baca pesan
        </button>
        <button
          type="button"
          onClick={readPost}
          disabled={busy}
          className="rounded border border-slate-400 px-2 py-1 text-[11px] font-medium hover:bg-slate-50 disabled:opacity-50"
        >
          Baca postingan
        </button>
        <button
          type="button"
          onClick={tryInsert}
          disabled={busy}
          className="rounded border border-slate-400 px-2 py-1 text-[11px] font-medium hover:bg-slate-50 disabled:opacity-50"
        >
          Tes masukkan teks
        </button>
      </div>

      {notice && (
        <p className={`mt-2 ${notice.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{notice.text}</p>
      )}

      {post && (
        <div className="mt-2 space-y-1 rounded bg-slate-50 p-1.5">
          <p className="text-[10px] text-slate-500">strategy={post.meta.strategy}</p>
          <p className="text-[11px] font-medium text-slate-700">{post.post.author ?? '(tanpa nama)'}</p>
          <p className="whitespace-pre-wrap break-words text-slate-700">
            {post.post.text.length > 240 ? `${post.post.text.slice(0, 240)}…` : post.post.text}
          </p>
        </div>
      )}

      {result && (
        <div className="mt-2 space-y-1">
          <p className="text-[10px] text-slate-500">
            rows={result.meta.rows} · skipped={result.meta.skipped} · strategy={result.meta.strategy}
          </p>
          <ul className="max-h-56 space-y-1 overflow-auto">
            {result.messages.map((m, i) => (
              <li key={i} className="rounded bg-slate-50 p-1.5">
                <span
                  className={`mr-1 rounded px-1 py-0.5 text-[9px] font-semibold uppercase ${
                    m.role === 'admin' ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'
                  }`}
                >
                  {m.role}
                </span>
                <span className="whitespace-pre-wrap break-words text-slate-700">
                  {m.message.length > 160 ? `${m.message.slice(0, 160)}…` : m.message}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
