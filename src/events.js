import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export const KINDS = ['Müsabaka', 'Kamp', 'Toplantı', 'Sosyal', 'Tatil', 'Diğer']
export const KIND_CLASS = { 'Müsabaka': 'k-mac', Kamp: 'k-kamp', 'Toplantı': 'k-top', Sosyal: 'k-sos', Tatil: 'k-tat', 'Diğer': 'k-dig' }

// Takvim tablosu henüz kurulmadıysa geri sayım bu etkinlikle çalışmaya devam eder
const FALLBACK = [{ id: 'yedek-terfi', title: 'Gelişim Ligine Terfi Müsabakaları', kind: 'Müsabaka', start_day: '2027-01-27', end_day: '2027-01-30', start_time: '09:00', place: '', note: '', created_at: '2026-12-17T00:00:00+03:00' }]

export function useEvents(reloadKey = 0) {
  const [rows, setRows] = useState(null)
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    supabase.from('events').select('*').order('start_day').order('start_time', { nullsFirst: true }).then(({ data, error }) => {
      if (error) { setMissing(true); setRows(FALLBACK) } else setRows(data || [])
    })
  }, [reloadKey])
  return { rows, missing }
}

// Geri sayımın beklediği biçim (Türkiye saati)
export function toCountdown(e) {
  const t = (e.start_time || '09:00').slice(0, 5)
  return {
    id: e.id,
    title: e.title,
    place: e.place,
    start: `${e.start_day}T${t}:00+03:00`,
    end: `${e.end_day}T20:00:00+03:00`,
    prepFrom: e.created_at,
  }
}

export function icsHref(e) {
  const d = (s) => s.replaceAll('-', '')
  const next = new Date(e.end_day + 'T00:00:00Z'); next.setUTCDate(next.getUTCDate() + 1)
  const esc = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n')
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const body = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kayseri Badminton//Portal//TR', 'BEGIN:VEVENT',
    `UID:${e.id}@kayseri-badminton`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${d(e.start_day)}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replaceAll('-', '')}`,
    `SUMMARY:${esc(e.title)}`, e.place ? `LOCATION:${esc(e.place)}` : '', e.note ? `DESCRIPTION:${esc(e.note)}` : '',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n')
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(body)
}
