/** "09:00" → "9 a.m.", "13:30" → "1:30 p.m." (Canadian style used on the care-team sheet). */
export function formatClockTime(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(':').map(Number)
  const suffix = h < 12 ? 'a.m.' : 'p.m.'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return m === 0 ? `${hour12} ${suffix}` : `${hour12}:${String(m).padStart(2, '0')} ${suffix}`
}

/** "8:05 p.m." for a timestamp, local time. */
export function formatTimeOfDay(iso: string): string {
  const d = new Date(iso)
  return formatClockTime(`${d.getHours()}:${d.getMinutes()}`)
}
