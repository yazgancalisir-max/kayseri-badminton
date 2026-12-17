import { useEffect, useState } from 'react'

import { icsHref, toCountdown, useEvents } from './events'

const DAY = 86400000
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const WEEKDAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt']
// Tarihleri her zaman Türkiye saatine göre göster
const tr = (iso) => new Date(new Date(iso).getTime() + 3 * 3600000)

function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

function dayList(ev) {
  const out = []
  const s = tr(ev.start), e = tr(ev.end)
  for (let d = Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()); d <= e.getTime(); d += DAY) out.push(new Date(d))
  return out
}

function rangeLabel(ev) {
  const s = tr(ev.start), e = tr(ev.end)
  const sameMonth = s.getUTCMonth() === e.getUTCMonth()
  return sameMonth
    ? `${s.getUTCDate()}–${e.getUTCDate()} ${MONTHS[s.getUTCMonth()]} ${s.getUTCFullYear()}`
    : `${s.getUTCDate()} ${MONTHS[s.getUTCMonth()]} – ${e.getUTCDate()} ${MONTHS[e.getUTCMonth()]} ${e.getUTCFullYear()}`
}

function phrase(days) {
  if (days > 21) return 'Hazırlık dönemi: her antrenman sayılır.'
  if (days > 7) return 'Son haftalara giriyoruz, tempo artıyor.'
  if (days > 1) return 'Son hafta! Dinlenme ve uykuya dikkat.'
  return 'Yarın büyük gün. Raketler hazır mı?'
}

function Shuttle() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20l5-5M9 15l-2-9 5 3 3-5 2 6 5 1-8 4z" fill="#fff" stroke="#2b1d17" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="5" cy="19" r="2.6" fill="var(--brand)" stroke="#fff" strokeWidth="1" />
    </svg>
  )
}

export default function Countdown({ now: fixedNow }) {
  const live = useNow()
  const now = fixedNow ?? live
  const { rows } = useEvents()
  // En yakın müsabaka; bittikten 2 gün sonra kart sıradakine geçer
  const raw = (rows || []).filter((e) => e.start_day).sort((a, b) => a.start_day.localeCompare(b.start_day)).find((e) => e.kind === 'Müsabaka' && now < new Date(toCountdown(e).end).getTime() + 2 * DAY)
  if (!raw) return null
  const ev = toCountdown(raw)

  const start = new Date(ev.start).getTime()
  const end = new Date(ev.end).getTime()
  const days = dayList(ev)
  const todayTr = tr(new Date(now).toISOString())
  const todayKey = Date.UTC(todayTr.getUTCFullYear(), todayTr.getUTCMonth(), todayTr.getUTCDate())

  let state = 'before'
  if (now >= start && now <= end) state = 'live'
  else if (now > end) state = 'done'

  const left = Math.max(0, start - now)
  const parts = [
    [Math.floor(left / DAY), 'gün'],
    [Math.floor(left / 3600000) % 24, 'saat'],
    [Math.floor(left / 60000) % 60, 'dakika'],
    [Math.floor(left / 1000) % 60, 'saniye'],
  ]
  // Hazırlık çubuğu: etkinlik eklendiği günden (en az 2 hafta önceden) başlar
  const prepFrom = Math.min(new Date(ev.prepFrom || now).getTime(), start - 14 * DAY)
  const pct = state === 'before' ? Math.min(100, Math.max(0, ((now - prepFrom) / (start - prepFrom)) * 100)) : 100
  const dayNo = days.findIndex((d) => d.getTime() === todayKey) + 1

  return (
    <section className={`cd card ${state}`} aria-label={`${ev.title} geri sayımı`}>
      <div className="cd-head">
        <span className="cd-tag">{state === 'live' ? 'Şu an sürüyor' : state === 'done' ? 'Tamamlandı' : 'Yaklaşan müsabaka'}</span>
        <h2>{ev.title}</h2>
        <p className="muted small">{rangeLabel(ev)}{ev.place ? ` · ${ev.place}` : ''}</p>
      </div>

      {state === 'before' && (
        <>
          <div className="cd-clock" role="timer" aria-live="off">
            {parts.map(([v, l], i) => (
              <div key={l} className={`cd-unit ${i === 0 ? 'main' : ''}`}>
                <b>{String(v).padStart(i === 0 ? 1 : 2, '0')}</b><span>{l}</span>
              </div>
            ))}
          </div>
          <div className="cd-road" aria-label={`Hazırlık yüzde ${Math.round(pct)} tamamlandı`}>
            <div className="cd-track"><div className="cd-fill" style={{ width: `${pct}%` }} /></div>
            <span className="cd-shuttle" style={{ left: `${pct}%` }}><Shuttle /></span>
            <div className="row between small muted"><span>Hazırlık başladı</span><span>Terfi</span></div>
          </div>
          <p className="cd-msg">{phrase(parts[0][0])}</p>
        </>
      )}

      {state === 'live' && <p className="cd-msg big">{dayNo ? `${dayNo}. gün` : 'Müsabakalar sürüyor'}. Sporcularımıza başarılar! 🏸</p>}
      {state === 'done' && <p className="cd-msg">Müsabakalar sona erdi. Emeği geçen herkese teşekkürler!</p>}

      <div className="cd-days">
        {days.map((d, i) => {
          const k = d.getTime()
          const cls = k < todayKey ? 'past' : k === todayKey ? 'now' : ''
          return (
            <div key={k} className={`cd-day ${cls}`}>
              <span>{WEEKDAYS[d.getUTCDay()]}</span>
              <b>{d.getUTCDate()}</b>
              <span>{i + 1}. gün</span>
            </div>
          )
        })}
      </div>

      {state === 'before' && (
        <a className="link small cd-ics" href={icsHref(raw)} download="musabaka.ics">Takvime ekle</a>
      )}
    </section>
  )
}
