import { useState } from 'react'
import { supabase } from './supabase'
import { useAsync } from './ui'

export default function Login({ recovery, onDone }) {
  const [mode, setMode] = useState(recovery ? 'newpass' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [msg, setMsg] = useState('')
  const { busy, err, run, setErr } = useAsync()

  function go(m) { setMode(m); setErr(''); setMsg('') }

  async function submit(e) {
    e.preventDefault()
    setMsg('')
    if (mode === 'login') {
      await run(() => supabase.auth.signInWithPassword({ email, password }))
    } else if (mode === 'signup') {
      const r = await run(() => supabase.auth.signUp({
        email, password,
        options: { data: { full_name: name, phone }, emailRedirectTo: window.location.origin },
      }))
      if (r && !r.data.session) setMsg('Kayıt alındı. E-postanıza gelen bağlantıya tıklayıp hesabınızı onaylayın, sonra giriş yapın.')
    } else if (mode === 'reset') {
      const r = await run(() => supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }))
      if (r) setMsg('Şifre yenileme bağlantısı e-postanıza gönderildi.')
    } else if (mode === 'newpass') {
      const r = await run(() => supabase.auth.updateUser({ password }))
      if (r) onDone()
    }
  }

  const titles = { login: 'Giriş yap', signup: 'Veli kaydı', reset: 'Şifremi unuttum', newpass: 'Yeni şifre belirle' }

  return (
    <div className="auth">
      <section className="side">
        <div className="brand"><img src="/logo.png" alt="" /> Kayseri Badminton Kulübü</div>
        <img className="crest" src="/logo.png" alt="Kayseri Badminton amblemi" />
        <div>
          <h1>Sporcu ve veli portalı</h1>
          <p>Antrenman takibi, gelişim ölçümleri ve antrenör geri bildirimleri tek yerde.</p>
        </div>
        <ul className="feats">
          <li>Çocuğunuzun gelişimini grafiklerle izleyin</li>
          <li>Antrenmana gelemeyeceğini tek dokunuşla bildirin</li>
          <li>Antrenörden gelen geri bildirimleri okuyun</li>
        </ul>
      </section>
      <div className="form">
      <form className="card login stack" onSubmit={submit}>
        <h2>{titles[mode]}</h2>
        {mode === 'signup' && (
          <>
            <p className="muted small">Kaydolduktan sonra antrenör hesabınızı çocuğunuzla eşleştirecek. Eşleşme yapılana kadar sadece duyuruları görürsünüz.</p>
            <label>Ad soyad<input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
            <label>Telefon<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></label>
          </>
        )}
        {mode !== 'newpass' && (
          <label>E-posta<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        )}
        {mode !== 'reset' && (
          <label>Şifre<input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
        )}
        {err && <p className="error">{tr(err)}</p>}
        {msg && <p className="notice">{msg}</p>}
        <button className="primary" disabled={busy} style={{ width: '100%' }}>{busy ? 'Bekleyin…' : titles[mode]}</button>
        {mode === 'login' && (
          <div className="row between small">
            <button type="button" className="link" onClick={() => go('signup')}>Hesabım yok, kaydol</button>
            <button type="button" className="link" onClick={() => go('reset')}>Şifremi unuttum</button>
          </div>
        )}
        {(mode === 'signup' || mode === 'reset') && (
          <button type="button" className="link small" onClick={() => go('login')}>Girişe dön</button>
        )}
      </form>
      </div>
    </div>
  )
}

function tr(m) {
  if (/Invalid login/i.test(m)) return 'E-posta veya şifre hatalı.'
  if (/Email not confirmed/i.test(m)) return 'E-posta adresiniz henüz onaylanmamış. Gelen kutunuzu kontrol edin.'
  if (/already registered/i.test(m)) return 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı deneyin.'
  if (/at least 6/i.test(m)) return 'Şifre en az 6 karakter olmalı.'
  return m
}
