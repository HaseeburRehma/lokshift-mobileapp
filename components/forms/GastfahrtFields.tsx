/**
 * Gastfahrt zum / vom Dienst — travel time in hours + minutes inside one
 * shift (change request Dec 2026, point 4). Same behaviour as the webapp's
 * GastfahrtFields. Values are minutes.
 */

import React, { useEffect, useState } from 'react'
import { Text, TextInput, View } from 'react-native'

import { C } from '@/components/time/ui'
import { useTranslation } from '@/lib/i18n'
import { formatHoursClock } from '@/lib/time/format'
import { travelFields, travelMinutes } from '@/lib/time/travel'

interface Props {
  toMinutes: number
  fromMinutes: number
  onChange: (toMinutes: number, fromMinutes: number) => void
}

export function GastfahrtFields({ toMinutes, fromMinutes, onChange }: Props) {
  const { locale } = useTranslation()
  const L = (de: string, en: string) => (locale === 'de' ? de : en)
  return (
    <View style={{ marginTop: 14, borderRadius: 16, borderWidth: 1, borderColor: C.slate100, backgroundColor: C.slate50, padding: 14, gap: 12 }}>
      <Duration label={L('Gastfahrt zum Dienst', 'Guest trip to duty')} value={toMinutes} onChange={(v) => onChange(v, fromMinutes)} L={L} />
      <Duration label={L('Gastfahrt vom Dienst', 'Guest trip from duty')} value={fromMinutes} onChange={(v) => onChange(toMinutes, v)} L={L} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 14, fontWeight: '800', color: C.violet700 }}>{L('Gastfahrt gesamt', 'Guest trips total')}</Text>
        <Text style={{ fontSize: 14, fontWeight: '800', color: C.violet700, fontVariant: ['tabular-nums'] }}>
          {formatHoursClock((toMinutes + fromMinutes) / 60)} {L('Std.', 'h')}
        </Text>
      </View>
      <Text style={{ fontSize: 11, color: C.slate400 }}>{L('Zählt nicht zu den Arbeitsstunden, wird separat ausgewiesen.', 'Not counted as working hours, shown separately.')}</Text>
    </View>
  )
}

function Duration({ label, value, onChange, L }: { label: string; value: number; onChange: (v: number) => void; L: (de: string, en: string) => string }) {
  const [text, setText] = useState(() => travelFields(value))
  // Another shift was opened or a value came from outside.
  useEffect(() => {
    setText((t) => (travelMinutes(t.hours, t.minutes) === value ? t : travelFields(value)))
  }, [value])
  const edit = (next: { hours: string; minutes: string }) => {
    setText(next)
    onChange(travelMinutes(next.hours, next.minutes))
  }
  const field = (key: 'hours' | 'minutes', maxLength: number, a11y: string) => (
    <TextInput
      value={text[key]}
      onChangeText={(v) => edit({ ...text, [key]: v.replace(/\D/g, '') })}
      // 90 min rolls over to 1 h 30 when the field is left.
      onBlur={() => setText(travelFields(value))}
      placeholder="0"
      placeholderTextColor={C.slate400}
      keyboardType="number-pad"
      maxLength={maxLength}
      accessibilityLabel={`${label} – ${a11y}`}
      style={{ width: 56, height: 44, borderRadius: 12, borderWidth: 1, borderColor: C.slate200, backgroundColor: '#FFFFFF', textAlign: 'center', fontSize: 15, fontWeight: '800', color: C.slate900 }}
    />
  )
  return (
    <View>
      <Text style={{ fontSize: 12, fontWeight: '600', color: C.slate600, marginBottom: 6 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {field('hours', 2, L('Stunden', 'hours'))}
        <Text style={{ fontSize: 12, fontWeight: '700', color: C.slate400 }}>{L('Std.', 'h')}</Text>
        {field('minutes', 3, L('Minuten', 'minutes'))}
        <Text style={{ fontSize: 12, fontWeight: '700', color: C.slate400 }}>Min.</Text>
      </View>
    </View>
  )
}
