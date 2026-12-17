import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { fmtDate, fmtShort, today } from '../ui'
import { Avatar, PROFILE_BUCKET, usePhotoUrls } from '../photos'
import Icon from '../icons'
import Countdown from '../Countdown'
import { Author, useAuthors } from '../Announcements'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Günaydın'
  if (h < 18) return 'İyi günler'
  return 'İyi akşamlar'
}

export default function Overview({ profile, athletes, unseen, pending, go }) {
  const [reports, setReports] = useState([])
  const [todayAtt, setTodayAtt] = useState([])
  const [ann, setAnn] = useState(null)
  const photos = usePhotoUrls(athletes)
  const myPhoto = usePhotoUrls([profile], PROFILE_BUCKET)[profile.id]
  const authorOf = useAuthors()

  useEffect(() => {
    Promise.all([
      supabase.from('absence_reports').select('athlete_id, day, reason').gte('day', today()).order('day').limit(12),
      supabase.from('attendance').select('status').eq('day', today()),
      supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(1),
    ]).then(([r, a, n]) => {
      setReports(r.data || [])
      setTodayAtt(a.data || [])
      setAnn(n.data?.[0] || null)
    })
  }, [])

  const active = athletes.filter((a) => a.active)
  const byId = Object.fromEntries(athletes.map((a) => [a.id, a]))
  const todayReports = reports.filter((r) => r.day === today())
  const came = todayAtt.filter((x) => x.status === 'geldi').length
  const first = (profile.full_name || '').split(' ')[0]

  return (
    <>
      <div className="welcome">
        <div className="row" style={{ gap: 14, alignItems: 'center' }}>
          {myPhoto && <Avatar name={profile.full_name} url={myPhoto} size={64} />}
          <div>
            <p className="muted" style={{ margin: 0 }}>{fmtDate(today())}</p>
            <h1>{greeting()}{first ? `, ${first} Hoca` : ''}</h1>
          </div>
        </div>
      </div>

      <div className="tiles">
        <button className="tile" onClick={() => go('sporcular')}>
          <span className="ico"><Icon name="users" /></span>
          <span className="big">{active.length}</span><span className="small muted">Aktif sporcu</span>
        </button>
        <button className={`tile ${todayReports.length ? 'hot' : ''}`} onClick={() => go('bildirimler')}>
          <span className="ico"><Icon name="calendar" /></span>
          <span className="big">{todayReports.length}</span><span className="small">Bugün gelemeyecek</span>
        </button>
        <button className={`tile ${unseen ? 'hot' : ''}`} onClick={() => go('bildirimler')}>
          <span className="ico"><Icon name="bell" /></span>
          <span className="big">{unseen}</span><span className="small">Okunmamış bildirim</span>
        </button>
        <button className={`tile ${pending ? 'hot' : ''}`} onClick={() => go('veliler')}>
          <span className="ico"><Icon name="link" /></span>
          <span className="big">{pending}</span><span className="small">Eşleşme bekleyen veli</span>
        </button>
      </div>

      <Countdown />

      <div className="dash">
        <div className="card tall">
          <div className="row between"><h2 style={{ margin: 0 }}>Gelemeyecekler</h2>
            <button className="link small" onClick={() => go('bildirimler')}>Tümü</button></div>
          {reports.length === 0 && <p className="muted">Yaklaşan devamsızlık bildirimi yok.</p>}
          <ul className="list">
            {reports.map((r, i) => {
              const a = byId[r.athlete_id]
              return (
                <li key={i} className="row" style={{ gap: 12 }}>
                  <Avatar name={a?.full_name || '?'} url={photos[r.athlete_id]} />
                  <span style={{ flex: 1 }}><b>{a?.full_name || 'Sporcu'}</b><br /><span className="muted small">{r.reason}</span></span>
                  <span className={`pill ${r.day === today() ? 'red' : 'amber'}`}>{r.day === today() ? 'Bugün' : fmtShort(r.day)}</span>
                </li>
              )
            })}
          </ul>
        </div>

          <div className="card">
            <h2>Hızlı işlemler</h2>
            <div className="quick">
              <button onClick={() => go('yoklama')}><Icon name="check" /> Yoklama al</button>
              <button onClick={() => go('duyurular')}><Icon name="megaphone" /> Duyuru yaz</button>
              <button onClick={() => go('sporcular', 'yeni')}><Icon name="plus" /> Sporcu ekle</button>
            </div>
            <p className="small muted" style={{ marginBottom: 0 }}>
              {todayAtt.length ? `Bugünkü yoklama alındı: ${came} sporcu geldi.` : 'Bugün henüz yoklama alınmadı.'}
            </p>
          </div>
          <div className="card">
            <h2>Son duyuru</h2>
            {ann ? (
              <>
                <b>{ann.title}</b> <span className="muted small">· {fmtDate(ann.created_at)}</span>
                {ann.body && <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{ann.body}</p>}
                <Author a={authorOf(ann.author_id)} />
              </>
            ) : <p className="muted" style={{ margin: 0 }}>Henüz duyuru yok.</p>}
          </div>
      </div>
    </>
  )
}
