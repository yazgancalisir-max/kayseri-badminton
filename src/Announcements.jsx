import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { fmtDate, useAsync } from './ui'
import { isNew } from './seen'
import { Avatar, PROFILE_BUCKET, usePhotoUrls } from './photos'

// seenAt verilirse (veli), o zamandan sonraki duyurular "Yeni" rozetiyle gösterilir.
export default function Announcements({ editable, limit, seenAt }) {
  const [rows, setRows] = useState([])
  const [f, setF] = useState({ title: '', body: '' })
  const { busy, err, run } = useAsync()
  const [coaches, setCoaches] = useState([])
  const photos = usePhotoUrls(coaches, PROFILE_BUCKET)

  // Yazan antrenörün adı ve fotoğrafı (006_duyuru_yazari.sql çalıştırılmadıysa sessizce boş kalır)
  useEffect(() => {
    supabase.rpc('coach_cards').then(({ data }) => setCoaches(data || []))
  }, [])
  const authorOf = (r) => coaches.find((c) => c.id === r.author_id)

  const load = useCallback(async () => {
    let q = supabase.from('announcements').select('*').order('created_at', { ascending: false })
    if (limit) q = q.limit(limit)
    const { data } = await q
    setRows(data || [])
  }, [limit])
  useEffect(() => { load() }, [load])

  async function add(e) {
    e.preventDefault()
    if (await run(() => supabase.from('announcements').insert(f))) { setF({ title: '', body: '' }); load() }
  }
  async function remove(id) {
    if (await run(() => supabase.from('announcements').delete().eq('id', id))) load()
  }

  return (
    <>
      {editable && (
        <form className="card stack" onSubmit={add}>
          <h2>Yeni duyuru</h2>
          <p className="muted small">Duyuruları tüm veliler görür.</p>
          <label>Başlık<input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Örn: Cumartesi antrenmanı 10:00'a alındı" /></label>
          <label>Açıklama<textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></label>
          {err && <p className="error">{err}</p>}
          <button className="primary" disabled={busy}>Yayınla</button>
        </form>
      )}
      <div className="card">
        <h2>Duyurular</h2>
        {rows.length === 0 && <p className="muted">Henüz duyuru yok.</p>}
        <ul className="list">
          {rows.map((r) => (
            <li key={r.id} className={isNew(r, seenAt) ? 'unread' : undefined}>
              <div className="row between">
                <b>{isNew(r, seenAt) && <span className="pill new">Yeni</span>}{r.title}</b>
                <span className="muted small">{fmtDate(r.created_at)}
                  {editable && <> · <button className="link danger" onClick={() => remove(r.id)}>Sil</button></>}
                </span>
              </div>
              {r.body && <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{r.body}</p>}
              {authorOf(r) && (
                <div className="author">
                  <Avatar name={authorOf(r).full_name} url={photos[r.author_id]} size={28} />
                  <span>{authorOf(r).full_name || 'Antrenör'}</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
