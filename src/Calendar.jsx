import { useState } from 'react'
import { supabase } from './supabase'
import { today, useAsync } from './ui'
import { KINDS, KIND_CLASS, icsHref, useEvents } from './events'

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const WD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']
const dt = (s) => new Date(s + 'T00:00:00')
const DAY = 86400000

function when(e) {
  const a = dt(e.start_day), b = dt(e.end_day)
  const time = e.start_time ? ` · ${e.start_time.slice(0, 5)}` : ''
  if (e.start_day === e.end_day) return `${WD[a.getDay()]}${time}`
  const n = Math.round((b - a) / DAY) + 1
  const end = a.getMonth() === b.getMonth() ? b.getDate() : `${b.getDate()} ${MONTHS[b.getMonth()]}`
  return `${a.getDate()}–${end} · ${n} gün${time}`
}

function relative(e, t) {
  const d = Math.round((dt(e.start_day) - dt(t)) / DAY)
  if (e.start_day <= t && e.end_day >= t) return ['Bugün', 'ok']
  if (d === 1) return ['Yarın', 'amber']
  if (d > 1 && d <= 30) return [`${d} gün kaldı`, '']
  return null
}

const EMPTY = { title: '', kind: 'Müsabaka', start_day: '', end_day: '', start_time: '', place: '', note: '' }

export default function Calendar({ editable }) {
  const [key, setKey] = useState(0)
  const { rows, missing } = useEvents(key)
  const [form, setForm] = useState(null) // null | EMPTY | event
  const [showPast, setShowPast] = useState(false)
  const [kind, setKind] = useState('')
  const { busy, err, run } = useAsync()
  const t = today()

  async function save(e) {
    e.preventDefault()
    const row = { ...form, end_day: form.end_day && form.end_day >= form.start_day ? form.end_day : form.start_day, start_time: form.start_time || null }
    if (form.tbd) { row.start_day = null; row.end_day = null }
    delete row.id; delete row.created_at; delete row.tbd
    const r = await run(() => form.id
      ? supabase.from('events').update(row).eq('id', form.id)
      : supabase.from('events').insert(row))
    if (r) { setForm(null); setKey((k) => k + 1) }
  }
  async function remove(id) {
    if (!window.confirm('Bu etkinlik silinsin mi?')) return
    if (await run(() => supabase.from('events').delete().eq('id', id))) { setForm(null); setKey((k) => k + 1) }
  }

  if (rows === null) return <p className="muted">Yükleniyor…</p>

  const all = rows.filter((e) => !kind || e.kind === kind)
  const tbd = all.filter((e) => !e.start_day)
  const filtered = all.filter((e) => e.start_day).sort((a, b) => (a.start_day + (a.start_time || '')).localeCompare(b.start_day + (b.start_time || '')))
  const past = filtered.filter((e) => e.end_day < t)
  const list = [...(showPast ? past : []), ...filtered.filter((e) => e.end_day >= t)]
  const groups = []
  for (const e of list) {
    const d = dt(e.start_day)
    const label = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
    if (groups.at(-1)?.label !== label) groups.push({ label, items: [] })
    groups.at(-1).items.push(e)
  }
  const set = (k) => (ev) => setForm({ ...form, [k]: ev.target.value })

  return (
    <>
      {editable && missing && (
        <div className="notice">Takvimi kullanmak için Supabase'de <b>003_takvim.sql</b> dosyasını bir kez çalıştırman gerekiyor. O zamana kadar geri sayım terfi müsabakalarını göstermeye devam eder.</div>
      )}
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Faaliyet takvimi</h2>
        {editable && !missing && <button className="primary" onClick={() => setForm({ ...EMPTY, start_day: t })}>+ Etkinlik ekle</button>}
      </div>

      {form && (
        <form className="card stack" onSubmit={save}>
          <h3>{form.id ? 'Etkinliği düzenle' : 'Yeni etkinlik'}</h3>
          <div className="fields">
            <label>Etkinlik adı<input required value={form.title} onChange={set('title')} placeholder="Örn: Kayseri İl Birinciliği" /></label>
            <label>Tür<select value={form.kind} onChange={set('kind')}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
            {!form.tbd && <label>Başlangıç<input type="date" required value={form.start_day || ''} onChange={set('start_day')} /></label>}
            {!form.tbd && <label>Bitiş (birden fazla gün ise)<input type="date" min={form.start_day} value={form.end_day || ''} onChange={set('end_day')} /></label>}
            <label>Saat (isteğe bağlı)<input type="time" value={form.start_time?.slice(0, 5) || ''} onChange={set('start_time')} /></label>
            <label>Yer<input value={form.place || ''} onChange={set('place')} placeholder="Örn: Kadir Has Spor Salonu" /></label>
          </div>
          <label className="row" style={{ gap: 8 }}>
            <input type="checkbox" checked={!!form.tbd} onChange={(ev) => setForm({ ...form, tbd: ev.target.checked })} style={{ width: 20, minHeight: 20, margin: 0 }} /> Tarih henüz belli değil
          </label>
          <label>Not<textarea value={form.note || ''} onChange={set('note')} placeholder="Velilerin bilmesi gerekenler: toplanma saati, malzeme…" /></label>
          {form.kind === 'Müsabaka' && <p className="small muted" style={{ margin: 0 }}>En yakın müsabaka ana sayfadaki geri sayımda otomatik görünür.</p>}
          {err && <p className="error">{err}</p>}
          <div className="row">
            <button className="primary" disabled={busy}>Kaydet</button>
            <button type="button" onClick={() => setForm(null)}>Vazgeç</button>
            {form.id && <button type="button" className="danger" onClick={() => remove(form.id)}>Sil</button>}
          </div>
        </form>
      )}

      <div className="row" style={{ marginBottom: 16 }}>
        <div className="kinds">
          <button className={!kind ? 'on' : ''} onClick={() => setKind('')}>Tümü</button>
          {KINDS.filter((k) => rows.some((e) => e.kind === k)).map((k) => (
            <button key={k} className={`${KIND_CLASS[k]} ${kind === k ? 'on' : ''}`} onClick={() => setKind(kind === k ? '' : k)}>{k}</button>
          ))}
        </div>
        {past.length > 0 && <button className="link small" onClick={() => setShowPast(!showPast)}>{showPast ? 'Geçmişi gizle' : `Geçmiş etkinlikler (${past.length})`}</button>}
      </div>

      {groups.length === 0 && tbd.length === 0 && <div className="card"><p className="muted" style={{ margin: 0 }}>{editable ? 'Henüz etkinlik yok. "Etkinlik ekle" ile başla.' : 'Yaklaşan etkinlik yok.'}</p></div>}

      {groups.map((g) => (
        <section key={g.label} className="cal-month">
          <h3>{g.label}</h3>
          <ul className="cal-list">
            {g.items.map((e) => {
              const rel = relative(e, t)
              const isPast = e.end_day < t
              return (
                <li key={e.id} className={`cal-item card ${KIND_CLASS[e.kind] || ''} ${isPast ? 'past' : ''}`}>
                  <div className="cal-date"><b>{dt(e.start_day).getDate()}</b><span>{MONTHS[dt(e.start_day).getMonth()].slice(0, 3)}</span></div>
                  <div className="grow">
                    <div className="row" style={{ gap: 8 }}>
                      <span className="cal-kind">{e.kind}</span>
                      {rel && <span className={`pill ${rel[1]}`}>{rel[0]}</span>}
                    </div>
                    <b className="cal-title">{e.title}</b>
                    <div className="muted small">{when(e)}{e.place ? ` · ${e.place}` : ''}</div>
                    {e.note && <p className="small" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{e.note}</p>}
                    <div className="row small" style={{ marginTop: 6, gap: 14 }}>
                      {!isPast && <a className="link" href={icsHref(e)} download="etkinlik.ics">Takvime ekle</a>}
                      {editable && !missing && <button className="link" onClick={() => { setForm({ ...e, tbd: !e.start_day }); window.scrollTo(0, 0) }}>Düzenle</button>}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {tbd.length > 0 && (
        <section className="cal-month">
          <h3>Tarihi açıklanacak</h3>
          <ul className="cal-list">
            {tbd.map((e) => (
              <li key={e.id} className={`cal-item card ${KIND_CLASS[e.kind] || ''}`}>
                <div className="cal-date"><b>?</b><span>tarih</span></div>
                <div className="grow">
                  <span className="cal-kind">{e.kind}</span>
                  <b className="cal-title">{e.title}</b>
                  {e.place && <div className="muted small">{e.place}</div>}
                  {e.note && <p className="small" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{e.note}</p>}
                  {editable && !missing && <button className="link small" style={{ marginTop: 6 }} onClick={() => { setForm({ ...e, tbd: true }); window.scrollTo(0, 0) }}>Düzenle</button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
