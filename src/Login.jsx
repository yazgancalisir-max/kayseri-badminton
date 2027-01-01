import { useState } from 'react'
import { supabase } from './supabase'
import { useAsync } from './ui'
import Icon from './icons'

export default function Login({ recovery, onDone }) {
  const [mode, setMode] = useState(recovery ? 'newpass' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [msg, setMsg] = useState('')
  const [show, setShow] = useState(false)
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

  const titles = { login: 'Giriş yap', signup: 'Kaydol', reset: 'Şifremi unuttum', newpass: 'Yeni şifre belirle' }
  const subs = {
    login: 'Hesabınla giriş yap, çocuğunun gelişimini takip et.',
    signup: 'Kaydolduktan sonra antrenör hesabını çocuğunla eşleştirecek. O zamana kadar sadece duyuruları görürsün.',
    reset: 'E-posta adresini yaz, şifre yenileme bağlantısı gönderelim.',
    newpass: 'Hesabın için yeni bir şifre belirle.',
  }

  return (
    <div className="auth">
      <div className="court" aria-hidden="true" />
      <section className="side">
        <img className="crest" src="/logo.png" alt="Kayseri Badminton amblemi" />
        <div>
          <p className="kicker">Kayseri Badminton Kulübü</p>
          <h1>Sporcu ve veli portalı</h1>
          <p className="lead">Antrenman takibi, gelişim ölçümleri ve antrenör geri bildirimleri tek yerde.</p>
        </div>
        <div className="feats">
          {[
            ['chart', 'Gelişim grafikleri', 'Sürat, sıçrama ve diğer testlerdeki ilerleme'],
            ['calendar', 'Devamsızlık bildirimi', 'Gelemeyeceği günü tek dokunuşla bildir'],
            ['message', 'Antrenör geri bildirimi', 'Teknik, taktik, kondisyon ve tutum puanları'],
          ].map(([i, t, d]) => (
            <div className="feat" key={t}><span className="ico"><Icon name={i} /></span><span><b>{t}</b><br /><span className="small">{d}</span></span></div>
          ))}
        </div>
      </section>
      <div className="form">
        <form className="card login stack" onSubmit={submit}>
          <img className="mini-crest" src="/logo.png" alt="" />
          {(mode === 'login' || mode === 'signup') && (
            <div className="switch" role="tablist">
              <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => go('login')}>Giriş yap</button>
              <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => go('signup')}>Kaydol</button>
            </div>
          )}
          <div>
            <h2 style={{ marginBottom: 4 }}>{mode === 'login' ? 'Tekrar hoş geldin' : titles[mode]}</h2>
            <p className="muted small" style={{ margin: 0 }}>{subs[mode]}</p>
          </div>
          {mode === 'signup' && (
            <>
              <Field icon="user" label="Ad soyad"><input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Veli adı soyadı" /></Field>
              <Field icon="phone" label="Telefon"><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="05xx xxx xx xx" /></Field>
            </>
          )}
          {mode !== 'newpass' && (
            <Field icon="mail" label="E-posta"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="ornek@mail.com" /></Field>
          )}
          {mode !== 'reset' && (
            <Field icon="lock" label="Şifre">
              <input type={show ? 'text' : 'password'} required minLength={mode === 'login' ? undefined : 8} value={password} onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'login' ? 'Şifren' : 'En az 8 karakter'} />
              <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Şifreyi gizle' : 'Şifreyi göster'}>{show ? 'Gizle' : 'Göster'}</button>
            </Field>
          )}
          {err && <p className="error">{tr(err)}</p>}
          {msg && <p className="notice">{msg}</p>}
          <button className="primary big-btn" disabled={busy}>{busy ? 'Bekleyin…' : titles[mode]}</button>
          {mode === 'login' && (
            <button type="button" className="link small" onClick={() => go('reset')} style={{ justifySelf: 'center' }}>Şifremi unuttum</button>
          )}
          {mode === 'reset' && (
            <button type="button" className="link small" onClick={() => go('login')}>← Girişe dön</button>
          )}
        </form>
        <p className="foot small">© {new Date().getFullYear()} Kayseri Badminton Kulübü</p>
      </div>
    </div>
  )
}

function Field({ icon, label, children }) {
  return (
    <label className="field">
      {label}
      <span className="ctl"><span className="fi"><Icon name={icon} /></span>{children}</span>
    </label>
  )
}

function tr(m) {
  if (/Invalid login/i.test(m)) return 'E-posta veya şifre hatalı.'
  if (/Email not confirmed/i.test(m)) return 'E-posta adresiniz henüz onaylanmamış. Gelen kutunuzu kontrol edin.'
  if (/already registered/i.test(m)) return 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı deneyin.'
  if (/at least \d+ characters/i.test(m)) return 'Şifre en az 8 karakter olmalı.'
  return m
}
