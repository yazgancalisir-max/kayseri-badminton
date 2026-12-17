import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { TopBar } from '../App'
import { fmtShort, iso, today, useAsync, SQUADS, SquadChip } from '../ui'
import { Avatar, usePhotoUrls } from '../photos'
import AthleteDetail from './AthleteDetail'
import Attendance from './Attendance'
import Reports from './Reports'
import Announcements from '../Announcements'
import Parents from './Parents'
import Tests from './Tests'
import Overview from './Overview'
import Calendar from '../Calendar'

export default function CoachApp({ profile, signOut }) {
  const [tab, setTab] = useState('ozet')
  const [startAdding, setStartAdding] = useState(false)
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
    ['ozet', 'Özet'],
    ['sporcular', 'Sporcular'],
    ['yoklama', 'Yoklama'],
    ['bildirimler', 'Bildirimler', unseen],
    ['takvim', 'Takvim'],
    ['duyurular', 'Duyurular'],
    ['veliler', 'Kullanıcılar', pending],
    ['testler', 'Testler'],
  ]

  function go(t, extra) { setTab(t); setOpenId(null); setStartAdding(extra === 'yeni'); loadCounts(); window.scrollTo(0, 0) }

  return (
    <>
      <TopBar title="Kayseri Badminton" sub="Antrenör paneli" tabs={tabs} tab={tab} setTab={go} signOut={signOut} />
      <main>
        {tab === 'ozet' && <Overview profile={profile} athletes={athletes} unseen={unseen} pending={pending} go={go} />}
        {tab === 'sporcular' && (openId
          ? <AthleteDetail id={openId} back={() => { setOpenId(null); loadAthletes() }} />
          : <AthleteList athletes={athletes} open={setOpenId} reload={loadAthletes} startAdding={startAdding} />)}
        {tab === 'yoklama' && <Attendance athletes={athletes.filter((a) => a.active)} />}
        {tab === 'bildirimler' && <Reports athletes={athletes} onChange={loadCounts} />}
        {tab === 'takvim' && <Calendar editable />}
        {tab === 'duyurular' && <Announcements editable />}
        {tab === 'veliler' && <Parents athletes={athletes} onChange={loadCounts} me={profile.id} />}
        {tab === 'testler' && <Tests />}
      </main>
    </>
  )
}

function AthleteList({ athletes, open, reload, startAdding }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [squad, setSquad] = useState('')
  const [grouping, setGrouping] = useState(false)
  const [showPassive, setShowPassive] = useState(false)
  const [adding, setAdding] = useState(startAdding)
  const [todayReports, setTodayReports] = useState([])
  const [rates, setRates] = useState({})

  useEffect(() => {
    supabase.from('absence_reports').select('athlete_id, day, reason').gte('day', today()).order('day')
      .then(({ data }) => setTodayReports(data || []))
    // Son 90 günün katılım oranları
    const d = new Date(); d.setDate(d.getDate() - 90)
    supabase.from('attendance').select('athlete_id, status').gte('day', iso(d)).then(({ data }) => {
      const m = {}
      for (const x of data || []) {
        m[x.athlete_id] ||= { g: 0, t: 0 }
        m[x.athlete_id].t++
        if (x.status === 'geldi') m[x.athlete_id].g++
      }
      setRates(m)
    })
  }, [])

  const cats = [...new Set(athletes.map((a) => a.category).filter(Boolean))].sort()
  const list = athletes.filter((a) =>
    (showPassive || a.active) &&
    (!cat || a.category === cat) &&
    (!squad || (squad === 'yok' ? !a.squad : a.squad === squad)) &&
    a.full_name.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr')))
  const nameOf = (id) => athletes.find((a) => a.id === id)?.full_name || ''
  const photos = usePhotoUrls(athletes)
  const active = athletes.filter((a) => a.active)
  const squadCount = (k) => active.filter((a) => (k === 'yok' ? !a.squad : a.squad === k)).length

  if (grouping) return <SquadEditor athletes={active} photos={photos} reload={reload} done={() => setGrouping(false)} />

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
        <span className="row">
          <button onClick={() => setGrouping(true)}>Grupları düzenle</button>
          <button className="primary" onClick={() => setAdding(true)}>+ Sporcu ekle</button>
        </span>
      </div>
      <div className="filters" role="group" aria-label="Grup">
        {[['', 'Tümü', active.length], ...SQUADS.map(([k, label]) => [k, label, squadCount(k)]), ['yok', 'Grupsuz', squadCount('yok')]].map(([k, label, n]) => (
          <button key={k} className={squad === k ? 'on' : ''} aria-pressed={squad === k} onClick={() => setSquad(k)}>
            {label}<span className="n">{n}</span>
          </button>
        ))}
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
              <Avatar name={a.full_name} url={photos[a.id]} size={52} />
              <span className="grow">
                <span className="row between" style={{ gap: 6 }}>
                  <b>{a.full_name}</b>
                  <span className="row" style={{ gap: 4 }}>
                    <SquadChip squad={a.squad} />
                    {a.category && <span className="chip">{a.category}</span>}
                  </span>
                </span>
                <span className="muted small">
                  {[a.birth_year, a.hand && `${a.hand} el`].filter(Boolean).join(' · ')}
                  {!a.active && ' · pasif'}
                  {rates[a.id] && ` · katılım %${Math.round((rates[a.id].g / rates[a.id].t) * 100)}`}
                </span>
                {rates[a.id] && <span className="meter"><i style={{ width: `${(rates[a.id].g / rates[a.id].t) * 100}%` }} /></span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}

// Sporcuları Pastırma / Mantı gruplarına hızlıca dağıtma ekranı. Her tıklama hemen kaydedilir.
function SquadEditor({ athletes, photos, reload, done }) {
  const [local, setLocal] = useState(() => Object.fromEntries(athletes.map((a) => [a.id, a.squad || null])))
  const [err, setErr] = useState('')

  async function setSquad(id, squad) {
    const prev = local[id]
    setLocal((m) => ({ ...m, [id]: squad }))
    setErr('')
    const { error } = await supabase.from('athletes').update({ squad }).eq('id', id)
    if (error) {
      setLocal((m) => ({ ...m, [id]: prev }))
      setErr(error.message.includes('squad') ? 'Gruplar için veritabanı güncellemesi henüz yapılmamış (004_gruplar.sql).' : error.message)
    }
  }

  const count = (k) => athletes.filter((a) => local[a.id] === k).length
  const options = [...SQUADS.map(([k, label]) => [k, label]), [null, 'Yok']]

  return (
    <>
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Antrenman grupları</h2>
        <button className="primary" onClick={() => { reload(); done() }}>Bitti</button>
      </div>
      <div className="squad-cards">
        {SQUADS.map(([k, label, desc]) => (
          <div key={k} className="card">
            <SquadChip squad={k} />
            <div className="big">{count(k)}</div>
            <div className="muted small">{desc}</div>
          </div>
        ))}
      </div>
      {err && <p className="error">{err}</p>}
      <div className="card">
        {athletes.length === 0 && <p className="muted">Aktif sporcu yok.</p>}
        <ul className="list">
          {athletes.map((a) => (
            <li key={a.id} className="row between">
              <span className="row" style={{ gap: 10 }}>
                <Avatar name={a.full_name} url={photos[a.id]} />
                <span><b>{a.full_name}</b>{a.category && <><br /><span className="muted small">{a.category}</span></>}</span>
              </span>
              <span className="seg" role="group" aria-label={a.full_name}>
                {options.map(([k, label]) => (
                  <button key={label} className={`${k || 'none'} ${local[a.id] === k ? 'on' : ''}`} aria-pressed={local[a.id] === k}
                    onClick={() => setSquad(a.id, k)}>{label}</button>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

export function AthleteForm({ athlete, onDone }) {
  const [f, setF] = useState(athlete || { full_name: '', birth_year: '', category: '', hand: 'Sağ', school: '', health_notes: '', active: true })
  const { busy, err, run } = useAsync()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function save(e) {
    e.preventDefault()
    const row = { ...f, birth_year: f.birth_year ? Number(f.birth_year) : null, squad: f.squad || null }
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
        <label>Antrenman grubu
          <select value={f.squad || ''} onChange={set('squad')}>
            <option value="">Grupsuz</option>
            {SQUADS.map(([k, label, desc]) => <option key={k} value={k}>{label} ({desc})</option>)}
          </select>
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
