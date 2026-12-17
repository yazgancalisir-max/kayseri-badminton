import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { fmtDate, today, useAsync, SQUADS, SquadChip } from '../ui'
import { Avatar, usePhotoUrls } from '../photos'

const STATES = [['geldi', 'Geldi'], ['gelmedi', 'Gelmedi'], ['izinli', 'İzinli']]

export default function Attendance({ athletes }) {
  const [day, setDay] = useState(today())
  const [cat, setCat] = useState('')
  const [squad, setSquad] = useState('')
  const [marks, setMarks] = useState({})
  const [saved, setSaved] = useState({})
  const [reports, setReports] = useState({})
  const [msg, setMsg] = useState('')
  const { busy, err, run } = useAsync()
  const photos = usePhotoUrls(athletes)

  useEffect(() => {
    let live = true
    setMsg('')
    Promise.all([
      supabase.from('attendance').select('*').eq('day', day),
      supabase.from('absence_reports').select('athlete_id, reason, note').eq('day', day),
    ]).then(([a, r]) => {
      if (!live) return
      const s = Object.fromEntries((a.data || []).map((x) => [x.athlete_id, x.status]))
      const rep = Object.fromEntries((r.data || []).map((x) => [x.athlete_id, x]))
      // Kaydedilmemiş günlerde veli bildirimi olanları "izinli" olarak getir
      const m = { ...s }
      for (const id of Object.keys(rep)) if (!m[id]) m[id] = 'izinli'
      setSaved(s); setMarks(m); setReports(rep)
    })
    return () => { live = false }
  }, [day])

  const cats = [...new Set(athletes.map((a) => a.category).filter(Boolean))].sort()
  const list = athletes.filter((a) => (!cat || a.category === cat) && (!squad || a.squad === squad))
  const dirty = Object.keys(marks).some((k) => marks[k] !== saved[k])

  function allPresent() {
    const m = { ...marks }
    for (const a of list) if (!m[a.id]) m[a.id] = 'geldi'
    setMarks(m)
  }

  async function save() {
    const rows = Object.entries(marks).map(([athlete_id, status]) => ({ athlete_id, day, status }))
    const r = await run(() => supabase.from('attendance').upsert(rows))
    if (r) { setSaved({ ...marks }); setMsg('Yoklama kaydedildi.') }
  }

  const n = (s) => list.filter((a) => marks[a.id] === s).length

  return (
    <>
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Yoklama: {fmtDate(day)}</h2>
        <span className="muted">{n('geldi')} geldi · {n('izinli')} izinli · {n('gelmedi')} gelmedi</span>
      </div>
      <div className="row" style={{ marginBottom: 16 }}>
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} style={{ flex: '0 1 180px', marginTop: 0 }} aria-label="Tarih" />
        <select value={cat} onChange={(e) => setCat(e.target.value)} style={{ flex: '0 1 180px', marginTop: 0 }} aria-label="Kategori">
          <option value="">Tüm kategoriler</option>
          {cats.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={squad} onChange={(e) => setSquad(e.target.value)} style={{ flex: '0 1 160px', marginTop: 0 }} aria-label="Grup">
          <option value="">Tüm gruplar</option>
          {SQUADS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <button onClick={allPresent}>Kalanları "geldi" yap</button>
      </div>
      <div className="card">
        {list.length === 0 && <p className="muted">Aktif sporcu yok.</p>}
        <ul className="list">
          {list.map((a) => (
            <li key={a.id} className="row between">
              <span className="row" style={{ gap: 10 }}>
                <Avatar name={a.full_name} url={photos[a.id]} />
                <span><b>{a.full_name}</b> <SquadChip squad={a.squad} />
                  {reports[a.id] && <><br /><span className="pill amber">Veli bildirdi: {reports[a.id].reason}</span></>}
                </span>
              </span>
              <span className="seg" role="group" aria-label={a.full_name}>
                {STATES.map(([k, label]) => (
                  <button key={k} className={`${k} ${marks[a.id] === k ? 'on' : ''}`} aria-pressed={marks[a.id] === k}
                    onClick={() => setMarks({ ...marks, [a.id]: k })}>{label}</button>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="row" style={{ position: 'sticky', bottom: 12 }}>
        <button className="primary" disabled={busy || !dirty} onClick={save}>{dirty ? 'Yoklamayı kaydet' : 'Kaydedildi'}</button>
        {msg && !dirty && <span className="pill">{msg}</span>}
        {err && <span className="error">{err}</span>}
      </div>
    </>
  )
}
