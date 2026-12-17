/**
 * Org-wide time-account overview — one row per active employee with their
 * year-to-date worked vs target hours.
 *
 * Pulls every time entry for the org in one query then computes per-
 * employee totals client-side. With the 100–200 user phase-1 cap from
 * the spec this is fine; if usage grows we'd want a server-side
 * aggregate view.
 */

import { useCallback, useEffect, useState } from 'react'
import { getSupabase } from '@/lib/supabase/client'
import { useUser } from '@/lib/user-context'
import { DEFAULT_MIN_HOURS_MONTH } from '@/lib/reports/monthly-report'
import { berlinDateKey } from '@/lib/time/berlin'

export interface OrgTimeAccount {
  employee_id: string
  full_name: string
  target_hours: number
  actual_hours: number
  balance: number
}

export function useOrganizationTimeAccounts() {
  const supabase = getSupabase()
  const { profile, isAdmin, isDispatcher } = useUser()
  const [accounts, setAccounts] = useState<OrgTimeAccount[]>([])
  const [loading, setLoading] = useState(true)

  const enabled = (isAdmin || isDispatcher) && !!profile?.organization_id

  const fetchAccounts = useCallback(async () => {
    if (!enabled) {
      setAccounts([])
      setLoading(false)
      return
    }
    setLoading(true)

    const yearStart = `${new Date().getFullYear()}-01-01`
    // Responses are capped at 1000 rows — page through the year's entries
    // (a year of 20 drivers is already several thousand rows). Planned
    // placeholders don't count as worked time (same rule as the reports).
    const entries: Array<{ employee_id: string; date: string; net_hours: number | null }> = []
    for (let from = 0; from < 200000; from += 1000) {
      const { data: page, error } = await supabase
        .from('time_entries')
        .select('id, employee_id, date, net_hours')
        .eq('organization_id', profile!.organization_id)
        .eq('is_planned', false)
        .eq('is_gastfahrt', false) // Gastfahrt is not working time (spec §5)
        .gte('date', yearStart)
        .order('id')
        .range(from, from + 999)
      if (error) {
        console.warn('[useOrgTimeAccounts]', error.message)
        break
      }
      entries.push(...((page ?? []) as typeof entries))
      if (!page || page.length < 1000) break
    }
    const { data: employees } = await supabase
      .from('profiles')
      .select('id, full_name, min_hours_month')
      .eq('organization_id', profile!.organization_id)
      .eq('is_internal', false) // internal test accounts never show (QA 20.11.)
      .eq('role', 'employee')
      .eq('is_active', true)

    // Worked hours per employee per month ('YYYY-MM').
    const byEmployee = new Map<string, Map<string, number>>()
    for (const e of (entries ?? [])) {
      const months = byEmployee.get(e.employee_id) ?? new Map<string, number>()
      const key = String(e.date).slice(0, 7)
      months.set(key, (months.get(key) ?? 0) + (Number(e.net_hours) || 0))
      byEmployee.set(e.employee_id, months)
    }
    const currentMonthKey = berlinDateKey().slice(0, 7)

    const rows: OrgTimeAccount[] = (employees ?? []).map((emp: any) => {
      // Year-to-date target: Mindeststunden/Monat (default 160) for every
      // month with worked time up to the current month — the same months
      // the employee's own time account counts (webapp rule too).
      const minPerMonth = emp.min_hours_month == null ? DEFAULT_MIN_HOURS_MONTH : Number(emp.min_hours_month)
      const months = Array.from((byEmployee.get(emp.id) ?? new Map<string, number>()).entries())
      const actual = months.reduce((sum, [, h]) => sum + h, 0)
      const target = months.filter(([key]) => key <= currentMonthKey).length * minPerMonth
      return {
        employee_id: emp.id,
        full_name: emp.full_name ?? '—',
        target_hours: Number(target.toFixed(2)),
        actual_hours: Number(actual.toFixed(2)),
        balance: Number((actual - target).toFixed(2)),
      }
    })

    rows.sort((a, b) => a.balance - b.balance) // worst-off first
    setAccounts(rows)
    setLoading(false)
  }, [supabase, enabled, profile])

  useEffect(() => { fetchAccounts() }, [fetchAccounts])

  return { accounts, loading, refetch: fetchAccounts }
}
