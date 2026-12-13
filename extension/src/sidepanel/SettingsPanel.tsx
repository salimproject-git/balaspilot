import { useEffect, useState } from 'react'
import { loadSettings, saveSettings, type Settings } from '../shared/settings'

export default function SettingsPanel() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    loadSettings()
      .then(setSettings)
      .catch(() => setNotice('Gagal membaca pengaturan.'))
  }, [])

  function update(patch: Partial<Settings>) {
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev))
    setNotice(null)
  }

  async function save() {
    if (!settings) return
    setBusy(true)
    setNotice(null)
    try {
      await saveSettings({
        webhookUrl: settings.webhookUrl.trim(),
        token: settings.token.trim(),
        count: Math.min(Math.max(Math.trunc(settings.count) || 10, 1), 30),
        context: settings.context.trim(),
      })
      setNotice('Pengaturan tersimpan.')
    } catch {
      setNotice('Gagal menyimpan pengaturan.')
    } finally {
      setBusy(false)
    }
  }

  if (!settings) {
    return (
      <div className="rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-500">
        {notice ?? 'Memuat pengaturan…'}
      </div>
    )
  }

  return (
    <div className="rounded-md border border-slate-300 bg-white p-2 text-xs">
      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-[10px] text-slate-500">
          URL webhook
          <input
            type="text"
            value={settings.webhookUrl}
            onChange={(e) => update({ webhookUrl: e.target.value })}
            placeholder="https://…/webhook/bp-generate-reply"
            className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700"
          />
        </label>

        <label className="flex flex-col gap-1 text-[10px] text-slate-500">
          Token (X-BP-Token)
          <input
            type="password"
            value={settings.token}
            onChange={(e) => update({ token: e.target.value })}
            placeholder="Samakan dengan node Config Token di n8n"
            className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700"
          />
        </label>

        <label className="flex flex-col gap-1 text-[10px] text-slate-500">
          Konteks jawaban (opsional)
          <textarea
            value={settings.context}
            onChange={(e) => update({ context: e.target.value })}
            rows={4}
            placeholder="Contoh: Saya pemilik toko kopi rumahan di Bandung. Jawab santai, singkat, jangan menjanjikan diskon."
            className="resize-y rounded border border-slate-300 px-2 py-1 text-xs text-slate-700"
          />
        </label>

        <div className="flex items-end gap-2">
          <label className="flex flex-col gap-1 text-[10px] text-slate-500">
            Jumlah pesan konteks
            <input
              type="number"
              min={1}
              max={30}
              value={settings.count}
              onChange={(e) => update({ count: Number(e.target.value) })}
              className="w-16 rounded border border-slate-300 px-2 py-1 text-xs text-slate-700"
            />
          </label>
          <button
            type="button"
            onClick={save}
            disabled={busy}
            className="rounded border border-slate-400 px-2 py-1 text-[11px] font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            Simpan
          </button>
        </div>

        {notice && <p className="text-[10px] text-slate-500">{notice}</p>}
      </div>
    </div>
  )
}
