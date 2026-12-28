import { FC } from 'react'
import { View } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'

type Props = {
  /** Clock minutes from midnight */
  minutes: number
  onChange: (minutes: number) => void
}

const toDate = (minutes: number): Date => {
  const date = new Date(2000, 0, 1, 0, 0, 0, 0)
  date.setMinutes(((minutes % 1440) + 1440) % 1440)
  return date
}

/** Native iOS time wheel, 5-minute steps, bound to minutes-from-midnight. */
const TimeWheel: FC<Props> = ({ minutes, onChange }) => (
  <View style={{ alignItems: 'center' }}>
    <DateTimePicker
      value={toDate(minutes)}
      mode="time"
      display="spinner"
      minuteInterval={5}
      themeVariant="dark"
      is24Hour
      onValueChange={(_, date) => {
        if (date) onChange(date.getHours() * 60 + date.getMinutes())
      }}
      style={{ height: 180, alignSelf: 'stretch' }}
    />
  </View>
)

export default TimeWheel
