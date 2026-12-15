import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { fmtDate, useAsync } from '../ui'

export default function Parents({ athletes, onChange }) {
  const [parents, setParents] = useState([])
  const [links, setLinks] = useState([])
  const { err, run } = useAsync()

  const load = useCallback(async () => {
    const [{ data: ps }, { data: ls }] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'parent').order('created_at', { ascending: false }),
      supabase.from('athlete_parents').select('*'),
    ])
    setParents(ps || []); setLinks(ls || [])
  }, [])

  useEffect(() => { load() }, [load])

  async function link(parent_id, athlete_id) {
    if (!athlete_id) return
    if (await run(() => supabase.from('athlete_parents').insert({ parent_id, athlete_id }))) { load(); onChange() }
  }
  async function unlink(parent_id, athlete_id) {
    if (await run(() => supabase.from('athlete_parents').delete().match({ parent_id, athlete_id }))) { load(); onChange() }
  }

  const childrenOf = (pid) => links.filter((l) => l.parent_id === pid).map((l) => athletes.find((a) => a.id === l.athlete_id)).filter(Boolean)
  const waiting = parents.filter((p) => childrenOf(p.id).length === 0)
  const linked = parents.filter((p) => childrenOf(p.id).length > 0)

  const Row = ({ p }) => {
    const kids = childrenOf(p.id)
    return (
      <li className="stack">
        <div className="row between">
          <div><b>{p.full_name || '(isimsiz)'}</b><div className="muted small">{p.email}{p.phone ? ` · ${p.phone}` : ''} · kayıt {fmtDate(p.created_at)}</div></div>
        </div>
        <div className="row">
          {kids.map((k) => (
            <span key={k.id} className="pill">{k.full_name}{' '}
              <button className="link small" aria-label={`${k.full_name} eşleşmesini kaldır`} onClick={() => unlink(p.id, k.id)}>✕</button>
            </span>
          ))}
          <select value="" onChange={(e) => link(p.id, e.target.value)} style={{ flex: '0 1 240px', marginTop: 0 }} aria-label="Çocuk ekle">
            <option value="">+ Çocuğu ile eşleştir</option>
            {athletes.filter((a) => !kids.includes(a)).map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
          </select>
        </div>
      </li>
    )
  }

  return (
    <>
      <div className="notice small">
        Veliler portal linkinden "Hesabım yok, kaydol" diyerek kendileri kaydolur. Kaydolan veli burada <b>eşleşme bekleyenler</b> listesine düşer.
        Onu çocuğuyla eşleştirdiğin anda çocuğunun sayfasını görmeye başlar. Bir veli birden fazla çocukla, bir çocuk da birden fazla veliyle eşleşebilir.
      </div>
      {err && <p className="error">{err}</p>}
      <div className="card">
        <h2>Eşleşme bekleyenler <span className="muted">({waiting.length})</span></h2>
        {waiting.length === 0 && <p className="muted">Bekleyen veli yok.</p>}
        <ul className="list">{waiting.map((p) => <Row key={p.id} p={p} />)}</ul>
      </div>
      <div className="card">
        <h2>Eşleşmiş veliler <span className="muted">({linked.length})</span></h2>
        <ul className="list">{linked.map((p) => <Row key={p.id} p={p} />)}</ul>
      </div>
    </>
  )
}
