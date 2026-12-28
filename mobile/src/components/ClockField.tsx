import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { formatMinutes } from '@helpers/sleep/habitual'
import { ui } from '@components/tonight/evening-ui'
import { palette } from '@styles/themes'

type Props = {
  label: string
  hint: string
  /** Clock minutes from midnight */
  minutes: number
  onChange: (minutes: number) => void
}

/** A labelled row with a clock time that opens the system time picker. */
export default function ClockField({ label, hint, minutes, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const ios = process.env.EXPO_OS === 'ios'
  const value = new Date(2000, 0, 1, 0, minutes)
  const picker = (
    <DateTimePicker
      value={value}
      mode="time"
      display={ios ? 'compact' : 'default'}
      minuteInterval={5}
      themeVariant="dark"
      is24Hour
      accessibilityLabel={label}
      onValueChange={(_, date) => {
        setOpen(false)
        if (date) onChange(date.getHours() * 60 + date.getMinutes())
      }}
      onDismiss={() => setOpen(false)}
    />
  )
  return (
    <View
      style={[
        ui.line,
        {
          marginHorizontal: 16,
          marginVertical: 3,
          minHeight: 58,
          paddingHorizontal: 16,
          borderRadius: 14,
          borderCurve: 'continuous',
          backgroundColor: palette.surface
        }
      ]}>
      <View style={{ flex: 1 }}>
        <Text style={ui.body}>{label}</Text>
        <Text style={ui.note}>{hint}</Text>
      </View>
      {ios ? (
        picker
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label + ', ' + formatMinutes(minutes)}
          onPress={() => setOpen(true)}
          style={{ padding: 12 }}>
          <Text style={ui.title}>{formatMinutes(minutes)}</Text>
          {open && picker}
        </Pressable>
      )}
    </View>
  )
}
