import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { TopBar } from '../App'
import { fmtShort, today, useAsync } from '../ui'
import { Avatar, usePhotoUrls } from '../photos'
import AthleteDetail from './AthleteDetail'
import Attendance from './Attendance'
import Reports from './Reports'
import Announcements from '../Announcements'
import Parents from './Parents'
import Tests from './Tests'

export default function CoachApp({ signOut }) {
  const [tab, setTab] = useState('sporcular')
  const [athletes, setAthletes] = useState([])
  const [openId, setOpenId] = useState(null)
  const [unseen, setUnseen] = useState(0)
  const [pending, setPending] = useState(0)

  const loadAthletes = useCallback(async () => {
    const { data } = await supabase.from('athletes').select('*').order('full_name')
    setAthletes(data || [])
  }, [])

  const loadCounts = useCallback(async () => {
    const r = await supabase.from('absence_reports').select('id', { count: 'exact', head: true }).eq('seen', false)
    setUnseen(r.count || 0)
    const [{ data: parents }, { data: links }] = await Promise.all([
      supabase.from('profiles').select('id').eq('role', 'parent'),
      supabase.from('athlete_parents').select('parent_id'),
    ])
    const linked = new Set((links || []).map((l) => l.parent_id))
    setPending((parents || []).filter((p) => !linked.has(p.id)).length)
  }, [])

  useEffect(() => { loadAthletes(); loadCounts() }, [loadAthletes, loadCounts])

  const tabs = [
    ['sporcular', 'Sporcular'],
    ['yoklama', 'Yoklama'],
    ['bildirimler', 'Devamsızlık bildirimleri', unseen],
    ['duyurular', 'Duyurular'],
    ['veliler', 'Veliler', pending],
    ['testler', 'Testler'],
  ]

  function go(t) { setTab(t); setOpenId(null); loadCounts() }

  return (
    <>
      <TopBar title="Antrenör paneli" tabs={tabs} tab={tab} setTab={go} signOut={signOut} />
      <main>
        {tab === 'sporcular' && (openId
          ? <AthleteDetail id={openId} back={() => { setOpenId(null); loadAthletes() }} />
          : <AthleteList athletes={athletes} open={setOpenId} reload={loadAthletes} />)}
        {tab === 'yoklama' && <Attendance athletes={athletes.filter((a) => a.active)} />}
        {tab === 'bildirimler' && <Reports athletes={athletes} onChange={loadCounts} />}
        {tab === 'duyurular' && <Announcements editable />}
        {tab === 'veliler' && <Parents athletes={athletes} onChange={loadCounts} />}
        {tab === 'testler' && <Tests />}
      </main>
    </>
  )
}

function AthleteList({ athletes, open, reload }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [showPassive, setShowPassive] = useState(false)
  const [adding, setAdding] = useState(false)
  const [todayReports, setTodayReports] = useState([])

  useEffect(() => {
    supabase.from('absence_reports').select('athlete_id, day, reason').gte('day', today()).order('day')
      .then(({ data }) => setTodayReports(data || []))
  }, [])

  const cats = [...new Set(athletes.map((a) => a.category).filter(Boolean))].sort()
  const list = athletes.filter((a) =>
    (showPassive || a.active) &&
    (!cat || a.category === cat) &&
    a.full_name.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr')))
  const nameOf = (id) => athletes.find((a) => a.id === id)?.full_name || ''
  const photos = usePhotoUrls(athletes)

  return (
    <>
      {todayReports.length > 0 && (
        <div className="notice">
          <b>Önümüzdeki günlerde gelemeyecekler:</b>{' '}
          {todayReports.map((r, i) => (
            <span key={i}>{i ? ', ' : ''}{nameOf(r.athlete_id)} ({fmtShort(r.day)}, {r.reason})</span>
          ))}
        </div>
      )}
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Sporcular <span className="muted">({list.length})</span></h2>
        <button className="primary" onClick={() => setAdding(true)}>+ Sporcu ekle</button>
      </div>
      {adding && <AthleteForm onDone={() => { setAdding(false); reload() }} />}
      <div className="row" style={{ marginBottom: 16 }}>
        <input placeholder="İsimle ara" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 200px', marginTop: 0 }} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} style={{ flex: '0 1 160px', marginTop: 0 }} aria-label="Kategori">
          <option value="">Tüm kategoriler</option>
          {cats.map((c) => <option key={c}>{c}</option>)}
        </select>
        <label className="row small" style={{ gap: 6 }}>
          <input type="checkbox" checked={showPassive} onChange={(e) => setShowPassive(e.target.checked)} style={{ width: 20, minHeight: 20, margin: 0 }} />
          Pasifleri göster
        </label>
      </div>
      {athletes.length === 0 ? (
        <div className="card"><p>Henüz sporcu yok. "Sporcu ekle" ile ilk sporcunu ekleyerek başla.</p></div>
      ) : (
        <div className="grid">
          {list.map((a) => (
            <button key={a.id} className="card ath" onClick={() => open(a.id)} style={{ marginBottom: 0 }}>
              <Avatar name={a.full_name} url={photos[a.id]} />
              <span>
                <b>{a.full_name}</b><br />
                <span className="muted small">
                  {[a.category, a.birth_year, a.hand && `${a.hand} el`].filter(Boolean).join(' · ')}
                  {!a.active && ' · pasif'}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}

export function AthleteForm({ athlete, onDone }) {
  const [f, setF] = useState(athlete || { full_name: '', birth_year: '', category: '', hand: 'Sağ', school: '', health_notes: '', active: true })
  const { busy, err, run } = useAsync()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function save(e) {
    e.preventDefault()
    const row = { ...f, birth_year: f.birth_year ? Number(f.birth_year) : null }
    delete row.created_at
    delete row.photo_path
    const r = await run(() => athlete
      ? supabase.from('athletes').update(row).eq('id', athlete.id)
      : supabase.from('athletes').insert(row))
    if (r) onDone()
  }

  return (
    <form className="card stack" onSubmit={save}>
      <h3>{athlete ? 'Sporcu bilgilerini düzenle' : 'Yeni sporcu'}</h3>
      <div className="fields">
        <label>Ad soyad<input required value={f.full_name} onChange={set('full_name')} /></label>
        <label>Doğum yılı<input type="number" inputMode="numeric" min="1990" max="2030" value={f.birth_year ?? ''} onChange={set('birth_year')} /></label>
        <label>Kategori<input list="cats" placeholder="U11, U13, U15…" value={f.category} onChange={set('category')} /></label>
        <label>Oynadığı el
          <select value={f.hand} onChange={set('hand')}><option>Sağ</option><option>Sol</option></select>
        </label>
        <label>Okul<input value={f.school} onChange={set('school')} /></label>
      </div>
      <datalist id="cats">{['U9', 'U11', 'U13', 'U15', 'U17', 'U19', 'Büyükler'].map((c) => <option key={c} value={c} />)}</datalist>
      <label>Sağlık notları (astım, alerji, sakatlık…)<textarea value={f.health_notes} onChange={set('health_notes')} /></label>
      {athlete && (
        <label className="row" style={{ gap: 8 }}>
          <input type="checkbox" checked={f.active} onChange={set('active')} style={{ width: 20, minHeight: 20, margin: 0 }} /> Aktif sporcu
        </label>
      )}
      {err && <p className="error">{err}</p>}
      <div className="row">
        <button className="primary" disabled={busy}>Kaydet</button>
        <button type="button" onClick={() => onDone()}>Vazgeç</button>
      </div>
    </form>
  )
}
