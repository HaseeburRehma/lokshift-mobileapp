/**
 * Gastfahrt zum / vom Dienst (change request Dec 2026, point 4) — identical
 * copy in the webapp and the mobile app. Stored in minutes; 90 min = 1:30.
 */

/** Minutes from the two input fields; empty = 0, at most 24 h. */
export function travelMinutes(hours: string, minutes: string): number {
  return Math.min(24 * 60, (parseInt(hours, 10) || 0) * 60 + (parseInt(minutes, 10) || 0))
}

/** Input field texts of stored minutes; 0 = both empty. */
export function travelFields(total: number): { hours: string; minutes: string } {
  return total > 0 ? { hours: String(Math.floor(total / 60)), minutes: String(total % 60) } : { hours: '', minutes: '' }
}
