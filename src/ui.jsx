import { useEffect, useRef, useState } from 'react'

export function today() {
  const d = new Date()
  return iso(d)
}

export function iso(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function fmtDate(s) {
  if (!s) return ''
  const d = s.length === 10 ? new Date(s + 'T00:00:00') : new Date(s)
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function fmtShort(s) {
  if (!s) return ''
  const d = s.length === 10 ? new Date(s + 'T00:00:00') : new Date(s)
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' })
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase('tr')).join('')
}

export const SCORE_LABELS = [
  ['technique', 'Teknik'],
  ['tactics', 'Taktik'],
  ['fitness', 'Kondisyon'],
  ['attitude', 'Tutum'],
]

export const REASONS = ['Hastalık', 'Okul / sınav', 'Aile programı', 'Sakatlık', 'Diğer']

export function Scores({ f }) {
  return (
    <div className="bars">
      {SCORE_LABELS.filter(([k]) => f[k]).map(([k, label]) => (
        <div className="bar" key={k}>
          <span>{label}</span>
          <span className="track"><span className="fill" style={{ width: `${f[k] * 20}%`, display: 'block' }} /></span>
          <b>{f[k]}</b>
        </div>
      ))}
    </div>
  )
}

export function StatusPill({ status }) {
  const cls = status === 'geldi' ? 'ok' : status === 'izinli' ? 'amber' : 'red'
  const text = status === 'geldi' ? 'Geldi' : status === 'izinli' ? 'İzinli' : 'Gelmedi'
  return <span className={`pill ${cls}`}>{text}</span>
}

// Basit SVG çizgi grafik: points = [{x: 'YYYY-MM-DD', y: number}]
export function LineChart({ points, unit }) {
  const ref = useRef(null)
  const [w, setW] = useState(300)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(() => setW(ref.current?.clientWidth || 300))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  const h = 180
  const pad = { l: 40, r: 14, t: 16, b: 28 }
  if (points.length === 0) return <p className="muted small">Henüz ölçüm yok.</p>
  const ys = points.map((p) => Number(p.y))
  let min = Math.min(...ys)
  let max = Math.max(...ys)
  if (min === max) { min -= 1; max += 1 }
  const xs = points.map((p) => new Date(p.x + 'T00:00:00').getTime())
  let x0 = Math.min(...xs)
  let x1 = Math.max(...xs)
  if (x0 === x1) { x0 -= 86400000; x1 += 86400000 }
  const X = (t) => pad.l + ((t - x0) / (x1 - x0)) * (w - pad.l - pad.r)
  const Y = (v) => pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(ys[i]).toFixed(1)}`).join('')
  return (
    <svg ref={ref} className="chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Ölçüm grafiği, ${unit}`}>
      <line x1={pad.l} x2={w - pad.r} y1={h - pad.b} y2={h - pad.b} stroke="var(--line)" />
      <text x={pad.l - 6} y={Y(max) + 4} textAnchor="end" fontSize="12" fill="var(--muted)">{+max.toFixed(2)}</text>
      <text x={pad.l - 6} y={Y(min) + 4} textAnchor="end" fontSize="12" fill="var(--muted)">{+min.toFixed(2)}</text>
      <path d={d} fill="none" stroke="var(--brand)" strokeWidth="2.5" />
      {points.map((p, i) => (
        <circle key={i} cx={X(xs[i])} cy={Y(ys[i])} r="4" fill="var(--accent)" stroke="var(--brand)" strokeWidth="2">
          <title>{`${fmtDate(p.x)}: ${p.y} ${unit}`}</title>
        </circle>
      ))}
      <text x={pad.l} y={h - 8} fontSize="12" fill="var(--muted)">{fmtShort(points[0].x)}</text>
      <text x={w - pad.r} y={h - 8} textAnchor="end" fontSize="12" fill="var(--muted)">{fmtShort(points[points.length - 1].x)}</text>
    </svg>
  )
}

export function useAsync() {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function run(fn) {
    setBusy(true)
    setErr('')
    try {
      const r = await fn()
      if (r?.error) throw r.error
      return r
    } catch (e) {
      setErr(e.message || String(e))
      return null
    } finally {
      setBusy(false)
    }
  }
  return { busy, err, run, setErr }
}

// Antrenman grupları. Sadece antrenör ekranlarında görünür.
export const SQUADS = [
  ['pastirma', 'Pastırma', 'Ana takım · hedef grup'],
  ['manti', 'Mantı', 'İkinci grup'],
]
export const squadName = (k) => SQUADS.find((s) => s[0] === k)?.[1] || ''

export function SquadChip({ squad }) {
  if (!squad) return null
  return <span className={`chip squad ${squad}`}>{squadName(squad)}</span>
}
