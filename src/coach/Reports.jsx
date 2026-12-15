import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { fmtDate, today } from '../ui'

export default function Reports({ athletes, onChange }) {
  const [rows, setRows] = useState([])
  const [parents, setParents] = useState({})
  const [past, setPast] = useState(false)

  const load = useCallback(async () => {
    let q = supabase.from('absence_reports').select('*')
    q = past ? q.lt('day', today()).order('day', { ascending: false }).limit(100) : q.gte('day', today()).order('day')
    const [{ data }, { data: ps }] = await Promise.all([q, supabase.from('profiles').select('id, full_name, phone')])
    setRows(data || [])
    setParents(Object.fromEntries((ps || []).map((p) => [p.id, p])))
  }, [past])

  useEffect(() => { load() }, [load])

  async function markSeen(id) {
    await supabase.from('absence_reports').update({ seen: true }).eq('id', id)
    load(); onChange()
  }

  const nameOf = (id) => athletes.find((a) => a.id === id)?.full_name || 'Bilinmeyen sporcu'

  return (
    <>
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{past ? 'Geçmiş bildirimler' : 'Bugün ve sonrası için bildirimler'}</h2>
        <button onClick={() => setPast(!past)}>{past ? 'Gelecek bildirimleri göster' : 'Geçmişi göster'}</button>
      </div>
      <div className="card">
        {rows.length === 0 && <p className="muted">Bildirim yok.</p>}
        <ul className="list">
          {rows.map((r) => {
            const p = parents[r.parent_id]
            return (
              <li key={r.id} className="row between">
                <div>
                  <b>{nameOf(r.athlete_id)}</b> · {fmtDate(r.day)} <span className="pill amber">{r.reason}</span>
                  {!r.seen && <span className="pill" style={{ marginInlineStart: 6 }}>Yeni</span>}
                  {r.note && <p style={{ margin: '4px 0 0' }}>{r.note}</p>}
                  <div className="muted small">Bildiren: {p?.full_name || 'Veli'}{p?.phone ? ` · ${p.phone}` : ''}</div>
                </div>
                {!r.seen && <button onClick={() => markSeen(r.id)}>Gördüm</button>}
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}
