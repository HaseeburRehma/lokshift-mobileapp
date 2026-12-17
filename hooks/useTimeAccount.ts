/**
 * Personal time-account hook — pulls all `time_entries` for the current
 * user, groups them by month and computes per-month worked/target/balance.
 *
 * Managerial users that want the whole-org overview use
 * useOrganizationTimeAccounts instead.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { startOfMonth, endOfMonth, format } from 'date-fns'
import { getSupabase } from '@/lib/supabase/client'
import { useUser } from '@/lib/user-context'
import { DEFAULT_MIN_HOURS_MONTH } from '@/lib/reports/monthly-report'
import { berlinDateKey } from '@/lib/time/berlin'

export interface MonthlyTimeData {
  key: string             // 'YYYY-MM'
  label: string           // 'May 2026'
  actualHours: number
  targetHours: number     // = Mindeststunden/Monat of the employee (default 160)
  difference: number
  workingDays: number     // count of unique dates with net_hours > 0
}

export function useTimeAccount(employeeId?: string) {
  const supabase = getSupabase()
  const { profile, session } = useUser()
  const [monthlyData, setMonthlyData] = useState<MonthlyTimeData[]>([])
  const [loading, setLoading] = useState(true)

  const targetId = employeeId ?? session?.user?.id

  const fetchData = useCallback(async () => {
    if (!profile?.organization_id || !targetId) { setLoading(false); return }
    setLoading(true)
    const [{ data, error }, prof] = await Promise.all([
      supabase
        .from('time_entries')
        .select('date, net_hours')
        .eq('organization_id', profile.organization_id)
        .eq('employee_id', targetId)
        // Ist = worked time: no planned placeholders, no Gastfahrten (spec §5).
        .eq('is_planned', false)
        .eq('is_gastfahrt', false)
        .order('date', { ascending: false }),
      // Target is the viewed employee's own Mindeststunden/Monat.
      supabase.from('profiles').select('min_hours_month').eq('id', targetId).maybeSingle(),
    ])

    if (error) {
      console.warn('[useTimeAccount] fetch failed:', error.message)
      setMonthlyData([])
      setLoading(false)
      return
    }

    // Group by YYYY-MM with both hours sum + unique-date set so we can
    // surface workingDays in the overview screen.
    const aggregator = new Map<string, { hours: number; dates: Set<string> }>()
    for (const row of (data ?? [])) {
      const date = row.date as string
      const key = date.slice(0, 7)
      if (!aggregator.has(key)) aggregator.set(key, { hours: 0, dates: new Set() })
      const agg = aggregator.get(key)!
      const h = Number(row.net_hours) || 0
      agg.hours += h
      if (h > 0) agg.dates.add(date)
    }

    // Target = Mindeststunden/Monat (default 160), fixed every month, same
    // as the monthly statement and the webapp; months after the current
    // German month get no target yet.
    const rawMin = (prof.data as { min_hours_month: number | null } | null)?.min_hours_month
    const minPerMonth = rawMin == null ? DEFAULT_MIN_HOURS_MONTH : Number(rawMin)
    const currentMonthKey = berlinDateKey().slice(0, 7)

    const months: MonthlyTimeData[] = Array.from(aggregator.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, agg]) => {
        const target = key > currentMonthKey ? 0 : minPerMonth
        return {
          key,
          label: format(new Date(`${key}-01`), 'MMMM yyyy'),
          actualHours: Number(agg.hours.toFixed(2)),
          targetHours: Number(target.toFixed(2)),
          difference: Number((agg.hours - target).toFixed(2)),
          workingDays: agg.dates.size,
        }
      })

    setMonthlyData(months)
    setLoading(false)
  }, [supabase, profile?.organization_id, targetId])

  useEffect(() => { fetchData() }, [fetchData])

  const totalBalance = useMemo(
    () => monthlyData.reduce((s, m) => s + m.difference, 0),
    [monthlyData],
  )

  return { monthlyData, totalBalance, loading, refetch: fetchData }
}
