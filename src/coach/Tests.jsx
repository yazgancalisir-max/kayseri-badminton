import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { useAsync } from '../ui'

export default function Tests() {
  const [tests, setTests] = useState([])
  const [f, setF] = useState({ name: '', unit: '', higher_is_better: 'true' })
  const { busy, err, run } = useAsync()

  const load = useCallback(async () => {
    const { data } = await supabase.from('tests').select('*').order('sort')
    setTests(data || [])
  }, [])
  useEffect(() => { load() }, [load])

  async function add(e) {
    e.preventDefault()
    const sort = Math.max(0, ...tests.map((t) => t.sort)) + 1
    const r = await run(() => supabase.from('tests').insert({ name: f.name, unit: f.unit, higher_is_better: f.higher_is_better === 'true', sort }))
    if (r) { setF({ name: '', unit: '', higher_is_better: 'true' }); load() }
  }
  async function remove(t) {
    if (await run(() => supabase.from('tests').delete().eq('id', t.id))) load()
  }

  return (
    <>
      <h2>Ölçüm testleri</h2>
      <p className="muted">Sporcu sayfalarındaki ölçümlerde bu testler listelenir. Bir testi silersen ona ait tüm ölçümler de silinir.</p>
      <form className="card fields" onSubmit={add} style={{ alignItems: 'end' }}>
        <label>Test adı<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Örn: Yan kayma (30 sn)" /></label>
        <label>Birim<input value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="sn, cm, adet" /></label>
        <label>Hangisi daha iyi?
          <select value={f.higher_is_better} onChange={(e) => setF({ ...f, higher_is_better: e.target.value })}>
            <option value="true">Yüksek değer</option><option value="false">Düşük değer (süre gibi)</option>
          </select>
        </label>
        <button className="primary" disabled={busy}>Test ekle</button>
      </form>
      {err && <p className="error">{err}</p>}
      <div className="card">
        <ul className="list">
          {tests.map((t) => (
            <li key={t.id} className="row between">
              <span><b>{t.name}</b> <span className="muted">{t.unit} · {t.higher_is_better ? 'yüksek iyi' : 'düşük iyi'}</span></span>
              <button className="link danger small" onClick={() => remove(t)}>Sil</button>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
