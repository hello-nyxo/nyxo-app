import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { time } from '@/health/night';
import { wall } from '@/lib/zone';

import { color } from './theme';

const H = 3600 * 1000;

/** The picked clock time on the day that puts it nearest `around`, so 1:00 after 23:00 lands on the next day. */
export function nearest(around: number, picked: Date) {
  const at = new Date(around);
  at.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
  let t = at.getTime();
  while (t - around > 12 * H) t -= 24 * H;
  while (around - t > 12 * H) t += 24 * H;
  return t;
}

/**
 * A clock time for a night: the native compact picker on iOS, a dialog on Android. With `offset`
 * the picker shows and sets the time in that zone, the one the night was slept in.
 */
export function TimeField({ value, offset, onChange }: { value: number; offset?: number; onChange: (t: number) => void }) {
  const [open, setOpen] = useState(false);
  // Pickers work in the device's zone; shift into the night's and back.
  const shift = wall(value, offset).getTime() - value;
  const shown = new Date(value + shift);
  const pick = (d: Date) => onChange(nearest(value + shift, d) - shift);
  if (process.env.EXPO_OS === 'ios') {
    return (
      <DateTimePicker
        value={shown}
        mode="time"
        display="compact"
        themeVariant="dark"
        accentColor={color.brandLight}
        onValueChange={(_, d) => pick(d)}
      />
    );
  }
  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={8} className="rounded-xl bg-raised px-3 py-1.5 active:opacity-70">
        <Text className="font-ui-strong text-[16px] text-ink tabular-nums">{time(value, offset)}</Text>
      </Pressable>
      {open ? (
        <DateTimePicker
          value={shown}
          mode="time"
          presentation="dialog"
          onChange={(e, d) => {
            setOpen(false);
            if (e.type === 'set' && d) pick(d);
          }}
          onDismiss={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
