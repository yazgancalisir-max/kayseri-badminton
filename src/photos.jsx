import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { initials } from './ui'

const BUCKET = 'athlete-photos'
export const PROFILE_BUCKET = 'profile-photos'

// Gizli fotoğraflar için süreli bağlantılar üretir: { id: url }
export function usePhotoUrls(athletes, bucket = BUCKET) {
  const [urls, setUrls] = useState({})
  const key = athletes.filter((a) => a.photo_path).map((a) => a.photo_path).join('|')
  useEffect(() => {
    const withPhoto = athletes.filter((a) => a.photo_path)
    if (withPhoto.length === 0) { setUrls({}); return }
    let live = true
    supabase.storage.from(bucket).createSignedUrls(withPhoto.map((a) => a.photo_path), 3600).then(({ data }) => {
      if (!live || !data) return
      const m = {}
      data.forEach((d, i) => { if (d.signedUrl) m[withPhoto[i].id] = d.signedUrl })
      setUrls(m)
    })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, bucket])
  return urls
}

export function Avatar({ name, url, size }) {
  const style = size ? { width: size, height: size, fontSize: size * 0.38 } : undefined
  return url
    ? <img className="avatar photo" src={url} alt="" style={style} />
    : <span className="avatar" style={style}>{initials(name)}</span>
}

// Fotoğrafı tarayıcıda küçültüp (en fazla 600 px) JPEG olarak yükler
async function shrink(file) {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 600 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85))
}

// table/bucket verilmezse sporcu fotoğrafı; antrenör fotoğrafı için table='profiles', bucket=PROFILE_BUCKET
export function PhotoUpload({ athlete, onDone, table = 'athletes', bucket = BUCKET, className = 'ghost' }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true); setErr('')
    try {
      const blob = await shrink(file)
      const path = `${athlete.id}/${Date.now()}.jpg`
      const up = await supabase.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      const old = athlete.photo_path
      const r = await supabase.from(table).update({ photo_path: path }).eq('id', athlete.id)
      if (r.error) throw r.error
      if (old) await supabase.storage.from(bucket).remove([old])
      onDone()
    } catch (x) {
      setErr(x.message || String(x))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true); setErr('')
    const old = athlete.photo_path
    const r = await supabase.from(table).update({ photo_path: null }).eq('id', athlete.id)
    if (!r.error && old) await supabase.storage.from(bucket).remove([old])
    setBusy(false)
    if (r.error) setErr(r.error.message); else onDone()
  }

  return (
    <span className="row" style={{ gap: 6 }}>
      <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
      <button className={className} disabled={busy} onClick={() => input.current.click()}>
        {busy ? 'Yükleniyor…' : athlete.photo_path ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}
      </button>
      {athlete.photo_path && !busy && <button className={className} onClick={remove}>Kaldır</button>}
      {err && <span className="error" style={className === 'ghost' ? { color: '#fff' } : undefined}>{err}</span>}
    </span>
  )
}
