import { useEffect, useState } from 'react'
import { supabase, configured } from './supabase'
import Login from './Login'
import CoachApp from './coach/CoachApp'
import ParentApp from './parent/ParentApp'

export default function App() {
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)
  const [recovery, setRecovery] = useState(false)
  const [profileErr, setProfileErr] = useState('')

  useEffect(() => {
    if (!configured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setProfile(null); setProfileErr(''); return }
    supabase.from('profiles').select('*').eq('id', session.user.id).single()
      .then(({ data, error }) => {
        setProfile(data)
        setProfileErr(error ? error.message : '')
      })
  }, [session])

  if (!configured) {
    return (
      <div className="center"><div className="card login">
        <h2>Kurulum eksik</h2>
        <p>Supabase bağlantı bilgileri girilmemiş. README dosyasındaki adımları izleyin.</p>
      </div></div>
    )
  }
  if (session === undefined) return <div className="center muted">Yükleniyor…</div>
  if (!session || recovery) return <Login recovery={recovery} onDone={() => setRecovery(false)} />
  if (!profile && profileErr) {
    return (
      <div className="center"><div className="card login stack">
        <h2>Profil yüklenemedi</h2>
        <p>Hesabınıza ait bilgiler alınamadı. Lütfen antrenöre haber verin.</p>
        <p className="muted small">Hata: {profileErr}</p>
        <button onClick={() => supabase.auth.signOut()}>Çıkış yap</button>
      </div></div>
    )
  }
  if (!profile) return <div className="center muted">Profil yükleniyor…</div>

  const signOut = () => supabase.auth.signOut()
  return profile.role === 'coach'
    ? <CoachApp profile={profile} signOut={signOut} />
    : <ParentApp profile={profile} signOut={signOut} />
}

export function TopBar({ title, sub, tabs, tab, setTab, signOut }) {
  return (
    <header className="top">
      <div className="in">
        <div className="brand"><img src="/icon.svg" alt="" /><span>{title}{sub && <small>{sub}</small>}</span></div>
        <button onClick={signOut}>Çıkış</button>
      </div>
      {tabs && (
        <nav className="tabs">
          {tabs.map(([k, label, n]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              {label}{n ? <span className="badge">{n}</span> : null}
            </button>
          ))}
        </nav>
      )}
    </header>
  )
}
