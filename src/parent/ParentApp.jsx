import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { TopBar } from '../App'
import AthleteView from '../AthleteView'
import Announcements from '../Announcements'
import Countdown from '../Countdown'
import Calendar from '../Calendar'
import { REASONS, fmtDate, today, useAsync } from '../ui'
import { getSeenAt, markSeen } from '../seen'

export default function ParentApp({ profile, signOut }) {
  const [kids, setKids] = useState(null)
  const [kidId, setKidId] = useState(null)
  const [tab, setTab] = useState('cocugum')
  // Bu ziyarette "Yeni" sayılacak duyuruların eşiği; sekme açılınca rozet sıfırlanır ama etiketler ziyaret boyunca kalır.
  const [seenAt] = useState(() => getSeenAt(profile.id))
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    supabase.from('announcements').select('created_at').gt('created_at', seenAt).then(({ data }) => setUnread((data || []).length))
  }, [seenAt])

  const sawAll = kids?.length === 0 || tab === 'duyurular'
  useEffect(() => {
    if (sawAll) { markSeen(profile.id); setUnread(0) }
  }, [sawAll, profile.id])

  useEffect(() => {
    supabase.from('athletes').select('id, full_name').order('full_name').then(({ data }) => {
      setKids(data || [])
      if (data?.length) setKidId(data[0].id)
    })
  }, [])

  if (kids === null) return <div className="center muted">Yükleniyor…</div>

  if (kids.length === 0) {
    return (
      <>
        <TopBar title="Kayseri Badminton" sub="Veli portalı" signOut={signOut} />
        <main>
          <div className="notice">
            Hoş geldiniz{profile.full_name ? `, ${profile.full_name}` : ''}. Hesabınız henüz çocuğunuzla eşleştirilmedi.
            Antrenör eşleştirmeyi yaptığında çocuğunuzun sayfası burada görünecek.
          </div>
          <Countdown />
          <Announcements seenAt={seenAt} />
        </main>
      </>
    )
  }

  const tabs = [['cocugum', kids.length > 1 ? 'Çocuklarım' : 'Çocuğum'], ['bildir', 'Gelemeyecek'], ['takvim', 'Takvim'], ['duyurular', 'Duyurular', unread]]

  return (
    <>
      <TopBar title="Kayseri Badminton" sub="Veli portalı" tabs={tabs} tab={tab} setTab={setTab} signOut={signOut} />
      <main>
        {kids.length > 1 && tab !== 'duyurular' && tab !== 'takvim' && (
          <div className="row" style={{ marginBottom: 16 }}>
            {kids.map((k) => (
              <button key={k.id} className={k.id === kidId ? 'primary' : ''} onClick={() => setKidId(k.id)}>{k.full_name}</button>
            ))}
          </div>
        )}
        {tab === 'cocugum' && kidId && (
          <>
            <Countdown />
            <Announcements limit={1} seenAt={seenAt} />
            <AthleteView key={kidId} id={kidId} />
          </>
        )}
        {tab === 'bildir' && <ReportAbsence kids={kids} kidId={kidId} />}
        {tab === 'takvim' && <Calendar />}
        {tab === 'duyurular' && <Announcements seenAt={seenAt} />}
      </main>
    </>
  )
}

function ReportAbsence({ kids, kidId }) {
  const [f, setF] = useState({ athlete_id: kidId, day: today(), until: '', reason: REASONS[0], note: '' })
  const [mine, setMine] = useState([])
  const [msg, setMsg] = useState('')
  const { busy, err, run } = useAsync()

  const load = useCallback(async () => {
    const { data } = await supabase.from('absence_reports').select('*').gte('day', today()).order('day')
    setMine(data || [])
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => { setF((x) => ({ ...x, athlete_id: kidId })) }, [kidId])

  async function save(e) {
    e.preventDefault()
    setMsg('')
    // Birden fazla gün seçildiyse her gün için ayrı bildirim oluştur
    const days = []
    const start = new Date(f.day + 'T00:00:00')
    const end = f.until && f.until > f.day ? new Date(f.until + 'T00:00:00') : start
    for (let d = new Date(start); d <= end && days.length < 31; d.setDate(d.getDate() + 1)) {
      const p = (n) => String(n).padStart(2, '0')
      days.push(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`)
    }
    const rows = days.map((day) => ({ athlete_id: f.athlete_id, day, reason: f.reason, note: f.note }))
    if (await run(() => supabase.from('absence_reports').insert(rows))) {
      setMsg('Bildiriminiz antrenöre iletildi. Teşekkürler!')
      setF({ ...f, note: '', until: '' })
      load()
    }
  }

  async function cancel(id) {
    if (await run(() => supabase.from('absence_reports').delete().eq('id', id))) load()
  }

  const nameOf = (id) => kids.find((k) => k.id === id)?.full_name || ''

  return (
    <>
      <form className="card stack" onSubmit={save}>
        <h2>Antrenmana gelemeyecek</h2>
        <div className="fields">
          {kids.length > 1 && (
            <label>Sporcu<select value={f.athlete_id} onChange={(e) => setF({ ...f, athlete_id: e.target.value })}>
              {kids.map((k) => <option key={k.id} value={k.id}>{k.full_name}</option>)}
            </select></label>
          )}
          <label>Tarih<input type="date" required min={today()} value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} /></label>
          <label>Bitiş tarihi (birden fazla gün ise)<input type="date" min={f.day} value={f.until} onChange={(e) => setF({ ...f, until: e.target.value })} /></label>
          <label>Neden<select value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>
            {REASONS.map((r) => <option key={r}>{r}</option>)}
          </select></label>
        </div>
        <label>Not (isteğe bağlı)<textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Antrenöre iletmek istediğiniz bir şey varsa yazın" /></label>
        {err && <p className="error">{err}</p>}
        {msg && <p className="notice">{msg}</p>}
        <button className="primary" disabled={busy}>Bildir</button>
      </form>
      <div className="card">
        <h2>Bildirimlerim</h2>
        {mine.length === 0 && <p className="muted">Yaklaşan bir bildiriminiz yok.</p>}
        <ul className="list">
          {mine.map((r) => (
            <li key={r.id} className="row between">
              <span><b>{nameOf(r.athlete_id)}</b> · {fmtDate(r.day)} · {r.reason}{' '}
                {r.seen ? <span className="pill">Antrenör gördü</span> : <span className="pill amber">İletildi</span>}</span>
              {!r.seen && <button className="link danger small" onClick={() => cancel(r.id)}>Geri al</button>}
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
