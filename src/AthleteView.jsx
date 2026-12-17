import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { LineChart, SCORE_LABELS, Scores, StatusPill, fmtDate, today, useAsync, squadName } from './ui'
import { AthleteForm } from './coach/CoachApp'
import { Avatar, PhotoUpload, usePhotoUrls } from './photos'

// Sporcunun sayfası. coach=true ise ekleme/silme formları ve özel notlar görünür.
export default function AthleteView({ id, coach }) {
  const [a, setA] = useState(null)
  const [feedback, setFeedback] = useState([])
  const [tests, setTests] = useState([])
  const [meas, setMeas] = useState([])
  const [tours, setTours] = useState([])
  const [att, setAtt] = useState([])
  const [notes, setNotes] = useState([])
  const [editing, setEditing] = useState(false)
  const photos = usePhotoUrls(a ? [a] : [])

  const load = useCallback(async () => {
    const q = (t) => supabase.from(t).select('*').eq('athlete_id', id)
    const [ath, fb, ts, ms, tr, at, cn] = await Promise.all([
      supabase.from('athletes').select('*').eq('id', id).single(),
      q('feedback').order('created_at', { ascending: false }),
      supabase.from('tests').select('*').order('sort'),
      q('measurements').order('measured_on'),
      q('tournaments').order('held_on', { ascending: false }),
      q('attendance').order('day', { ascending: false }),
      coach ? q('coach_notes').order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
    ])
    setA(ath.data); setFeedback(fb.data || []); setTests(ts.data || []); setMeas(ms.data || [])
    setTours(tr.data || []); setAtt(at.data || []); setNotes(cn.data || [])
  }, [id, coach])

  useEffect(() => { load() }, [load])

  if (!a) return <p className="muted">Yükleniyor…</p>

  const del = async (table, rowId) => {
    await supabase.from(table).delete().eq('id', rowId)
    load()
  }

  const count = (s) => att.filter((x) => x.status === s).length
  const total = att.length
  const rate = total ? Math.round((count('geldi') / total) * 100) : null

  return (
    <>
      <div className="hero">
        <Avatar name={a.full_name} url={photos[a.id]} size={88} />
        <div style={{ flex: 1 }}>
          <h1>{a.full_name}</h1>
          <div>{[coach && squadName(a.squad), a.category, a.birth_year && `${a.birth_year} doğumlu`, a.hand && `${a.hand} el`, a.school].filter(Boolean).join(' · ')}</div>
        </div>
        {rate !== null && (
          <div className="ring" style={{ '--p': rate }} title="Katılım oranı"><div style={{ textAlign: 'center' }}><b>%{rate}</b><span>katılım</span></div></div>
        )}
        {coach && (
          <div className="row">
            <PhotoUpload athlete={a} onDone={load} />
            <button onClick={() => setEditing(!editing)} className="onbrand">Bilgileri düzenle</button>
          </div>
        )}
      </div>
      {editing && <AthleteForm athlete={a} onDone={() => { setEditing(false); load() }} />}
      {coach && a.health_notes && <div className="notice"><b>Sağlık notu:</b> {a.health_notes}</div>}

      <div className="card">
        <h2>Devam durumu</h2>
        <div className="stats">
          <div className="stat"><div className="big">{rate === null ? '–' : `%${rate}`}</div><span className="small">Katılım</span></div>
          <div className="stat ok"><div className="big">{count('geldi')}</div><span className="small">Geldi</span></div>
          <div className="stat amber"><div className="big">{count('izinli')}</div><span className="small">İzinli</span></div>
          <div className="stat red"><div className="big">{count('gelmedi')}</div><span className="small">Gelmedi</span></div>
        </div>
        {att.length > 0 && (
          <details style={{ marginTop: 12 }}>
            <summary>Son antrenmanlar</summary>
            <ul className="list">
              {att.slice(0, 20).map((x) => (
                <li key={x.day} className="row between"><span>{fmtDate(x.day)}</span><StatusPill status={x.status} /></li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <div className="cols2">
        <div className="card">
          <h2>Antrenör geri bildirimleri</h2>
          {coach && <FeedbackForm athleteId={id} onDone={load} />}
          {feedback.length === 0 && <p className="muted">Henüz geri bildirim yok.</p>}
          <ul className="list">
            {feedback.map((f) => (
              <li key={f.id} className="stack">
                <div className="row between">
                  <b>{fmtDate(f.created_at)}</b>
                  {coach && <button className="link danger small" onClick={() => del('feedback', f.id)}>Sil</button>}
                </div>
                <Scores f={f} />
                {f.comment && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{f.comment}</p>}
              </li>
            ))}
          </ul>
        </div>

        {coach && (
          <div className="card">
            <h2>Özel notlarım</h2>
            <p className="muted small">Bu notları sadece sen görürsün, veliler göremez.</p>
            <NoteForm athleteId={id} onDone={load} />
            <ul className="list">
              {notes.map((n) => (
                <li key={n.id}>
                  <div className="row between"><span className="muted small">{fmtDate(n.created_at)}</span>
                    <button className="link danger small" onClick={() => del('coach_notes', n.id)}>Sil</button></div>
                  <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{n.body}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="card">
        <h2>Gelişim ölçümleri</h2>
        {coach && <MeasureForm athleteId={id} tests={tests} onDone={load} />}
        {meas.length === 0 && <p className="muted">Henüz ölçüm yok.</p>}
        <div className="cols2 flat">
          {tests.filter((t) => meas.some((m) => m.test_id === t.id)).map((t) => {
            const rows = meas.filter((m) => m.test_id === t.id)
            const last = rows[rows.length - 1]
            const prev = rows[rows.length - 2]
            const diff = prev ? Number(last.value) - Number(prev.value) : null
            const good = diff === null || diff === 0 ? null : (diff > 0) === t.higher_is_better
            return (
              <div key={t.id}>
                <div className="row between">
                  <h3 style={{ margin: 0 }}>{t.name}</h3>
                  <span><b>{last.value} {t.unit}</b>{diff !== null && diff !== 0 && (
                    <span className={`pill ${good ? 'ok' : 'red'}`} style={{ marginInlineStart: 6 }}>{diff > 0 ? '+' : ''}{+diff.toFixed(2)}</span>
                  )}</span>
                </div>
                <LineChart points={rows.map((m) => ({ x: m.measured_on, y: m.value }))} unit={t.unit} />
                {coach && (
                  <details className="small"><summary>Kayıtlar</summary>
                    <ul className="list">{rows.map((m) => (
                      <li key={m.id} className="row between"><span>{fmtDate(m.measured_on)}: {m.value} {t.unit}</span>
                        <button className="link danger" onClick={() => del('measurements', m.id)}>Sil</button></li>
                    ))}</ul>
                  </details>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="card">
        <h2>Turnuvalar</h2>
        {coach && <TournamentForm athleteId={id} onDone={load} />}
        {tours.length === 0 ? <p className="muted">Henüz turnuva kaydı yok.</p> : (
          <div className="scroll">
            <table>
              <thead><tr><th>Tarih</th><th>Turnuva</th><th>Kategori</th><th>Derece</th>{coach && <th />}</tr></thead>
              <tbody>{tours.map((t) => (
                <tr key={t.id}><td>{fmtDate(t.held_on)}</td><td>{t.name}</td><td>{t.category}</td><td><b>{t.result}</b></td>
                  {coach && <td><button className="link danger small" onClick={() => del('tournaments', t.id)}>Sil</button></td>}</tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}

function FeedbackForm({ athleteId, onDone }) {
  const empty = { technique: '', tactics: '', fitness: '', attitude: '', comment: '' }
  const [f, setF] = useState(empty)
  const [open, setOpen] = useState(false)
  const { busy, err, run } = useAsync()
  if (!open) return <button className="primary" onClick={() => setOpen(true)} style={{ marginBottom: 12 }}>+ Geri bildirim yaz</button>
  async function save(e) {
    e.preventDefault()
    const row = { athlete_id: athleteId, comment: f.comment }
    for (const [k] of SCORE_LABELS) row[k] = f[k] ? Number(f[k]) : null
    if (await run(() => supabase.from('feedback').insert(row))) { setF(empty); setOpen(false); onDone() }
  }
  return (
    <form className="stack" onSubmit={save} style={{ marginBottom: 16 }}>
      <div className="fields">
        {SCORE_LABELS.map(([k, label]) => (
          <label key={k}>{label}
            <select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
              <option value="">Puan yok</option>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        ))}
      </div>
      <label>Yorum (veli görür)<textarea required value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })}
        placeholder="Örn: Ön alan oyunu çok gelişti, arka alan clear vuruşlarında ayak çalışmasına odaklanmalı." /></label>
      {err && <p className="error">{err}</p>}
      <div className="row"><button className="primary" disabled={busy}>Kaydet</button><button type="button" onClick={() => setOpen(false)}>Vazgeç</button></div>
    </form>
  )
}

function NoteForm({ athleteId, onDone }) {
  const [body, setBody] = useState('')
  const { busy, err, run } = useAsync()
  async function save(e) {
    e.preventDefault()
    if (await run(() => supabase.from('coach_notes').insert({ athlete_id: athleteId, body }))) { setBody(''); onDone() }
  }
  return (
    <form className="stack" onSubmit={save} style={{ marginBottom: 12 }}>
      <textarea required value={body} onChange={(e) => setBody(e.target.value)} placeholder="Kendine not al…" />
      {err && <p className="error">{err}</p>}
      <button disabled={busy}>Notu kaydet</button>
    </form>
  )
}

function MeasureForm({ athleteId, tests, onDone }) {
  const [testId, setTestId] = useState('')
  const [value, setValue] = useState('')
  const [day, setDay] = useState(today())
  const { busy, err, run } = useAsync()
  async function save(e) {
    e.preventDefault()
    const r = await run(() => supabase.from('measurements').insert({ athlete_id: athleteId, test_id: testId, value: Number(value.replace(',', '.')), measured_on: day }))
    if (r) { setValue(''); onDone() }
  }
  const unit = tests.find((t) => t.id === testId)?.unit
  return (
    <form className="fields" onSubmit={save} style={{ marginBottom: 16, alignItems: 'end' }}>
      <label>Test<select required value={testId} onChange={(e) => setTestId(e.target.value)}>
        <option value="">Seç</option>{tests.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select></label>
      <label>Değer{unit ? ` (${unit})` : ''}<input required inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} /></label>
      <label>Tarih<input type="date" required value={day} onChange={(e) => setDay(e.target.value)} /></label>
      <button className="primary" disabled={busy}>Ölçüm ekle</button>
      {err && <p className="error">{err}</p>}
    </form>
  )
}

function TournamentForm({ athleteId, onDone }) {
  const empty = { name: '', held_on: today(), category: '', result: '' }
  const [f, setF] = useState(empty)
  const { busy, err, run } = useAsync()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function save(e) {
    e.preventDefault()
    if (await run(() => supabase.from('tournaments').insert({ ...f, athlete_id: athleteId }))) { setF(empty); onDone() }
  }
  return (
    <form className="fields" onSubmit={save} style={{ marginBottom: 16, alignItems: 'end' }}>
      <label>Turnuva<input required value={f.name} onChange={set('name')} /></label>
      <label>Tarih<input type="date" value={f.held_on} onChange={set('held_on')} /></label>
      <label>Kategori<input value={f.category} onChange={set('category')} placeholder="U13 Tek Erkek" /></label>
      <label>Derece<input value={f.result} onChange={set('result')} placeholder="1., Çeyrek final…" /></label>
      <button className="primary" disabled={busy}>Turnuva ekle</button>
      {err && <p className="error">{err}</p>}
    </form>
  )
}
