/**
 * Required fields of a shift before it is submitted (change request Dec
 * 2026, point 1) — identical copy in the webapp and the mobile app. Returns
 * every missing or unreadable field at once, in screen order.
 */

import { isValidDate, isValidTime } from '@/lib/time/shift-hours'

export type ShiftField = 'date' | 'startTime' | 'endTime'

export function missingShiftFields(
  v: { date: string; startTime: string; endTime: string },
  locale: 'de' | 'en' = 'de',
): { field: ShiftField; message: string }[] {
  const L = (de: string, en: string) => (locale === 'de' ? de : en)
  const out: { field: ShiftField; message: string }[] = []
  if (!v.date.trim()) out.push({ field: 'date', message: L('Bitte trage das Datum ein.', 'Please enter the date.') })
  else if (!isValidDate(v.date)) out.push({ field: 'date', message: L('Bitte prüfe das Datum (JJJJ-MM-TT).', 'Please check the date (YYYY-MM-DD).') })
  if (!v.startTime.trim()) out.push({ field: 'startTime', message: L('Bitte trage die Startzeit ein.', 'Please enter the start time.') })
  else if (!isValidTime(v.startTime)) out.push({ field: 'startTime', message: L('Bitte prüfe die Startzeit (HH:MM).', 'Please check the start time (HH:MM).') })
  if (!v.endTime.trim()) out.push({ field: 'endTime', message: L('Bitte trage die Endzeit ein.', 'Please enter the end time.') })
  else if (!isValidTime(v.endTime)) out.push({ field: 'endTime', message: L('Bitte prüfe die Endzeit (HH:MM).', 'Please check the end time (HH:MM).') })
  return out
}
