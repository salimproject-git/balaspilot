import { useEffect, useMemo, useRef, useState } from 'react'
import { getActivePlatform, sendToActiveTab } from '../shared/messaging'
import { PLATFORM_LABEL } from '../shared/platform'
import { loadSettings, saveSettings } from '../shared/settings'
import {
  PENDING_GENERATE_KEY,
  TONE_LABEL,
  TONES,
  type GenerateRequest,
  type GenerateResponse,
  type GetMessagesResult,
  type GetPostContextResult,
  type PendingGenerateRequest,
  type Platform,
  type PostInfo,
  type TargetSelectedMessage,
  type Tone,
} from '../shared/types'
import { requestDraft } from '../shared/webhook'
import { maskPhones } from '../utils/phoneMask'
import DebugPanel from './DebugPanel'
import SettingsPanel from './SettingsPanel'

type Phase = 'idle' | 'loading' | 'ready' | 'error'

const STATUS_STYLE: Record<GenerateResponse['status'], string> = {
  OK: 'bg-emerald-100 text-emerald-700',
  PARTIAL: 'bg-amber-100 text-amber-800',
  INSUFFICIENT: 'bg-rose-100 text-rose-700',
}

/** Tampilkan maksimal 2 variasi. */
const MAX_SUGGESTIONS = 2

export default function App() {
  const [tone, setTone] = useState<Tone>('friendly')
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<GenerateResponse | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [insertNotice, setInsertNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [sending, setSending] = useState(false)
  const [openPanel, setOpenPanel] = useState<'debug' | 'settings' | null>(null)
  const [platform, setPlatform] = useState<Platform | null>(null)
  const [linkedinTarget, setLinkedinTarget] = useState<string | null>(null)
  const [targetNotice, setTargetNotice] = useState<string | null>(null)
  const [context, setContext] = useState('')

  // Ref ke fungsi generate terbaru agar listener storage (didaftarkan sekali)
  // selalu memakai tone & konteks terkini.
  const generateRef = useRef<
    ((override?: { post: PostInfo; targetId?: string }) => Promise<void>) | null
  >(null)
  const handledPendingIds = useRef<Set<string>>(new Set())

  // Muat konteks jawaban tersimpan saat side panel dibuka.
  useEffect(() => {
    loadSettings()
      .then((s) => setContext(s.context))
      .catch(() => {})
  }, [])

  // Terima permintaan generate dari tombol inline LinkedIn di halaman.
  // Permintaan disimpan sementara di chrome.storage.session oleh background.
  useEffect(() => {
    let alive = true

    async function consume(pending: PendingGenerateRequest | undefined) {
      if (!pending || !pending.post?.text?.trim()) return
      if (handledPendingIds.current.has(pending.id)) return
      handledPendingIds.current.add(pending.id)
      await chrome.storage.session.remove(PENDING_GENERATE_KEY).catch(() => {})
      if (!alive) return
      setTargetNotice(null)
      await generateRef.current?.({ post: pending.post, targetId: pending.targetId })
    }

    chrome.storage.session
      .get(PENDING_GENERATE_KEY)
      .then((res) => {
        if (alive) {
          void consume(res[PENDING_GENERATE_KEY] as PendingGenerateRequest | undefined)
        }
      })
      .catch(() => {})

    const onChanged = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area !== 'session') return
      const change = changes[PENDING_GENERATE_KEY]
      if (change?.newValue) void consume(change.newValue as PendingGenerateRequest)
    }
    chrome.storage.onChanged.addListener(onChanged)
    return () => {
      alive = false
      chrome.storage.onChanged.removeListener(onChanged)
    }
  }, [])

  // Pantau tab aktif supaya mode (WhatsApp / Threads / LinkedIn) berubah otomatis.
  useEffect(() => {
    let alive = true

    async function refresh() {
      const next = await getActivePlatform().catch(() => null)
      if (!alive) return
      setPlatform(next)
      if (next !== 'linkedin') setLinkedinTarget(null)
    }

    void refresh()
    const onActivated = () => void refresh()
    const onUpdated = (_tabId: number, info: chrome.tabs.OnUpdatedInfo) => {
      if (info.url || info.status === 'complete') void refresh()
    }
    const onMessage = (message: unknown) => {
      const msg = message as TargetSelectedMessage
      if (msg?.type === 'BP_TARGET_SELECTED' && msg.platform === 'linkedin') {
        setLinkedinTarget(msg.targetId)
        setTargetNotice('Target postingan LinkedIn dipilih. Klik Generate Komentar.')
      }
    }

    chrome.tabs.onActivated.addListener(onActivated)
    chrome.tabs.onUpdated.addListener(onUpdated)
    chrome.runtime.onMessage.addListener(onMessage)
    return () => {
      alive = false
      chrome.tabs.onActivated.removeListener(onActivated)
      chrome.tabs.onUpdated.removeListener(onUpdated)
      chrome.runtime.onMessage.removeListener(onMessage)
    }
  }, [])

  const suggestions = useMemo(
    () => (result ? result.suggestions.slice(0, MAX_SUGGESTIONS) : []),
    [result],
  )

  const selected = useMemo(
    () => suggestions.find((s) => s.id === selectedId) ?? null,
    [suggestions, selectedId],
  )

  async function generate(override?: { post: PostInfo; targetId?: string }) {
    setPhase('loading')
    setError(null)
    setInsertNotice(null)
    setTargetNotice(null)
    try {
      const settings = await loadSettings()
      if (!settings.webhookUrl.trim()) {
        throw new Error('URL webhook belum diisi. Buka Pengaturan koneksi n8n.')
      }
      if (!settings.token.trim()) {
        throw new Error('Token belum diisi. Buka Pengaturan koneksi n8n dan samakan dengan n8n.')
      }

      const active = await getActivePlatform()
      if (!active) {
        throw new Error(
          'Tab aktif bukan WhatsApp Web, Threads, atau LinkedIn. Buka salah satunya lalu coba lagi.',
        )
      }
      setPlatform(active)

      const userContext = context.trim() ? maskPhones(context.trim()) : undefined

      let request: GenerateRequest
      if (active === 'whatsapp') {
        const { messages } = await sendToActiveTab<GetMessagesResult>({
          type: 'BP_GET_MESSAGES',
          count: settings.count,
        })
        if (messages.length === 0) {
          throw new Error('Tidak ada pesan yang bisa dibaca dari chat ini.')
        }
        request = {
          platform: 'whatsapp',
          mode: 'reply_dm',
          conversation_id: 'conv_local',
          tone,
          context: messages.map((m) => ({ role: m.role, message: maskPhones(m.message) })),
          user_context: userContext,
        }
      } else {
        let post: PostInfo
        if (active === 'linkedin' && override) {
          if (override.targetId) setLinkedinTarget(override.targetId)
          post = override.post
        } else {
          const ctx = await sendToActiveTab<GetPostContextResult>({
            type: 'BP_GET_POST_CONTEXT',
            count: settings.count,
            targetId: active === 'linkedin' ? (linkedinTarget ?? undefined) : undefined,
          })
          post = ctx.post
        }
        if (!post.text.trim()) {
          throw new Error('Teks postingan kosong, tidak ada yang bisa dijadikan bahan komentar.')
        }
        request = {
          platform: active,
          mode: 'comment',
          conversation_id: 'conv_local',
          tone,
          context: [],
          user_context: userContext,
          post: { author: post.author, text: maskPhones(post.text) },
        }
      }

      const next = await requestDraft(settings, request)
      setResult(next)
      const first = next.suggestions[0]
      setSelectedId(first.id)
      setDraft(first.text)
      setPhase('ready')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan tidak dikenal.')
      setPhase('error')
    }
  }

  // Simpan referensi generate terbaru (dipakai listener storage permintaan inline).
  generateRef.current = generate

  function pick(id: string) {
    const s = suggestions.find((x) => x.id === id)
    if (!s) return
    setSelectedId(s.id)
    setDraft(s.text)
    setInsertNotice(null)
  }

  async function persistContext() {
    try {
      const s = await loadSettings()
      await saveSettings({ ...s, context: context.trim() })
    } catch {
      // Abaikan: konteks tetap dipakai untuk generate sesi ini.
    }
  }

  async function insertToChat() {
    if (!draft.trim()) return
    setInsertNotice(null)
    try {
      await sendToActiveTab<null>({ type: 'BP_INSERT_TEXT', text: draft })
      setInsertNotice({
        ok: true,
        text: `Teks dimasukkan ke ${targetLabel}. Periksa lalu kirim manual.`,
      })
    } catch (e) {
      setInsertNotice({ ok: false, text: e instanceof Error ? e.message : 'Gagal memasukkan teks.' })
    }
  }

  async function sendToChat() {
    if (!draft.trim() || sending) return
    setInsertNotice(null)
    setSending(true)
    try {
      await sendToActiveTab<null>({ type: 'BP_SEND_TEXT', text: draft })
      setInsertNotice({ ok: true, text: `Pesan sudah dikirim. Cek di ${targetLabel}.` })
    } catch (e) {
      setInsertNotice({ ok: false, text: e instanceof Error ? e.message : 'Gagal mengirim pesan.' })
    } finally {
      setSending(false)
    }
  }

  const isSocial = platform === 'threads' || platform === 'linkedin'
  const targetLabel = platform ? PLATFORM_LABEL[platform] : 'kolom chat'
  const generateLabel = isSocial ? 'Generate Komentar' : 'Generate Reply'
  const emptyHint =
    platform === 'threads'
      ? 'Buka satu thread/postingan di Threads, lalu klik Generate Komentar.'
      : platform === 'linkedin'
        ? 'Buka postingan LinkedIn (klik Comment untuk memilih target), lalu klik Generate Komentar.'
        : platform === 'whatsapp'
          ? 'Buka chat di WhatsApp Web, lalu klik Generate Reply.'
          : 'Buka tab WhatsApp Web, Threads, atau LinkedIn, lalu klik Generate.'

  const busy = phase === 'loading'
  const canAct = !!selected && draft.trim().length > 0 && !sending

  return (
    <div className="flex min-h-screen flex-col gap-3 p-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpenPanel((p) => (p === 'debug' ? null : 'debug'))}
          title="Debug content script"
          aria-label="Debug content script"
          aria-expanded={openPanel === 'debug'}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-slate-600 ${
            openPanel === 'debug'
              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
              : 'border-slate-300 bg-white hover:bg-slate-50'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="m8 2 1.88 1.88" />
            <path d="M14.12 3.88 16 2" />
            <path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1" />
            <path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6Z" />
            <path d="M12 20v-9" />
            <path d="M6.53 9C4.6 8.8 3 7.1 3 5" />
            <path d="M6 13H2" />
            <path d="M3 21c0-2.1 1.7-3.9 3.8-4" />
            <path d="M20.97 5c0 2.1-1.6 3.8-3.5 4" />
            <path d="M22 13h-4" />
            <path d="M17.2 17c2.1.1 3.8 1.9 3.8 4" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setOpenPanel((p) => (p === 'settings' ? null : 'settings'))}
          aria-expanded={openPanel === 'settings'}
          className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium text-slate-600 ${
            openPanel === 'settings'
              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
              : 'border-slate-300 bg-white hover:bg-slate-50'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3.5 w-3.5"
            aria-hidden="true"
          >
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          Pengaturan koneksi n8n
        </button>
      </div>

      {openPanel === 'debug' && <DebugPanel />}
      {openPanel === 'settings' && <SettingsPanel />}

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span
          className={`rounded-full px-2 py-0.5 font-semibold ${
            platform ? 'bg-slate-100 text-slate-600' : 'bg-amber-100 text-amber-800'
          }`}
        >
          {platform ? PLATFORM_LABEL[platform] : 'Tab tidak didukung'}
        </span>
        {isSocial && <span className="text-slate-400">mode komentar</span>}
        {linkedinTarget && <span className="font-medium text-emerald-600">target dipilih</span>}
      </div>

      {targetNotice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-700">
          {targetNotice}
        </div>
      )}

      <div className="flex items-center gap-2">
        <label htmlFor="tone" className="text-xs font-medium text-slate-600">
          Tone
        </label>
        <select
          id="tone"
          value={tone}
          onChange={(e) => setTone(e.target.value as Tone)}
          disabled={busy}
          className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
        >
          {TONES.map((t) => (
            <option key={t} value={t}>
              {TONE_LABEL[t]}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => void generate()}
          disabled={busy}
          className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? 'Membuat…' : result ? 'Regenerate' : generateLabel}
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="answer-context" className="text-xs font-medium text-slate-600">
          Konteks jawaban <span className="font-normal text-slate-400">(opsional)</span>
        </label>
        <textarea
          id="answer-context"
          value={context}
          onChange={(e) => setContext(e.target.value)}
          onBlur={persistContext}
          rows={2}
          placeholder="Mis. Saya pemilik toko kopi. Jawab santai, jangan janjikan diskon."
          className="w-full resize-y rounded-md border border-slate-300 bg-white p-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {busy && (
        <div className="animate-pulse rounded-md border border-slate-200 bg-white p-3 text-xs text-slate-500">
          Menyusun draft balasan…
        </div>
      )}

      {!busy && !result && !error && (
        <div className="rounded-md border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
          {emptyHint}
        </div>
      )}

      {!busy && result && (
        <>
          <span
            className={`w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[result.status]}`}
          >
            {result.status}
          </span>

          {result.missing_info.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
              Perlu dikonfirmasi dulu: {result.missing_info.join('; ')}
            </div>
          )}

          <div className="flex flex-col gap-2">
            {suggestions.map((s, i) => {
              const active = s.id === selectedId
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => pick(s.id)}
                  className={`rounded-md border p-2 text-left text-xs transition ${
                    active
                      ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Variasi {i + 1}
                  </span>
                  <span className="whitespace-pre-wrap text-slate-700">{s.text}</span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="draft" className="text-xs font-medium text-slate-600">
              Edit sebelum dimasukkan
            </label>
            <textarea
              id="draft"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={5}
              className="w-full resize-y rounded-md border border-slate-300 bg-white p-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={insertToChat}
              disabled={!canAct}
              title="Masukkan ke kolom chat tanpa mengirim"
              aria-label="Masukkan ke kolom chat tanpa mengirim"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
                <path d="M10 8l4 4-4 4" />
                <path d="M14 12H3" />
              </svg>
            </button>
            <button
              type="button"
              onClick={sendToChat}
              disabled={!canAct}
              title="Kirim sekarang — pesan langsung terkirim"
              aria-label="Kirim sekarang"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M22 2 11 13" />
                <path d="M22 2 15 22l-4-9-9-4 20-7Z" />
              </svg>
            </button>
            <span className="text-[10px] text-slate-400">
              {sending ? 'Mengirim…' : 'Ikon pesawat = kirim'}
            </span>
          </div>

          {insertNotice && (
            <div
              className={`rounded-md border p-2 text-xs ${
                insertNotice.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {insertNotice.text}
            </div>
          )}

          <p className="text-[10px] leading-relaxed text-slate-400">
            Ikon panah hanya memasukkan teks. Ikon pesawat langsung mengirim — periksa dulu sebelum
            menekan.
          </p>
        </>
      )}
    </div>
  )
}
