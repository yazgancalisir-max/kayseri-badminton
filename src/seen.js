// Velinin duyuruları en son ne zaman gördüğünü bu cihazda saklar (veritabanı gerekmez).
// İlk girişte son 14 günün duyuruları "Yeni" sayılır, daha eskiler okunmuş kabul edilir.
const key = (userId) => `duyuru-goruldu:${userId}`
const FIRST_VISIT_DAYS = 14

export function getSeenAt(userId) {
  try {
    const v = localStorage.getItem(key(userId))
    if (v) return v
  } catch { /* gizli sekme vb. */ }
  return new Date(Date.now() - FIRST_VISIT_DAYS * 86400000).toISOString()
}

export function markSeen(userId, at = new Date().toISOString()) {
  try { localStorage.setItem(key(userId), at) } catch { /* yoksay */ }
}

export const isNew = (row, seenAt) => !!seenAt && row.created_at > seenAt
