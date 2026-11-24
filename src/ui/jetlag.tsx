import { Link } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';

import { jetLag } from '@/health/jetlag';
import { time, type Night } from '@/health/night';
import { deviceOffset } from '@/lib/zone';

import { Group } from './cards';
import { color } from './theme';

const read = () => ({ now: Date.now(), offset: deviceOffset() });

/** The time and this device's UTC offset, re-read whenever the app comes to the front (say, after a flight). */
function useClock() {
  const [clock, setClock] = useState(read);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && setClock(read()));
    return () => sub.remove();
  }, []);
  return clock;
}

/** 420 → "7h", 330 → "5h 30m". */
const hours = (minutes: number) => `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}`;

/** After a flight: how far the clock moved, how far along the body clock is, and today's plan. */
export function JetLagCard({ nights }: { nights: Night[] }) {
  const { now, offset } = useClock();
  const plan = jetLag(nights, now, offset);
  if (!plan) return null;
  const range = ([from, to]: [number, number]) => `${time(from)}–${time(to)}`;

  return (
    <Group>
      <Link href="/coaching/internal-clock" asChild>
        <Pressable className="gap-3 px-4 pb-4 pt-5 active:opacity-60">
          <View className="flex-row items-center gap-3">
            <SymbolView name={{ ios: plan.shift > 0 ? 'airplane.departure' : 'airplane.arrival', android: 'flight' }} size={22} tintColor={color.brandLight} />
            <Text className="flex-1 font-display text-[30px] leading-[36px] text-ink tabular-nums">
              {plan.shift > 0 ? '+' : '−'}
              {hours(Math.abs(plan.shift))}
            </Text>
            <Text className="font-ui-strong text-[15px] text-ink-2 tabular-nums">
              Day {plan.day} of {plan.days}
            </Text>
          </View>
          <View className="flex-row gap-1.5">
            {Array.from({ length: plan.days }, (_, i) => (
              <View key={i} className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: i < plan.day ? color.brandLight : color.raised }} />
            ))}
          </View>
        </Pressable>
      </Link>
      <Row icon={{ ios: 'moon.fill', android: 'bedtime' }} tint={color.mint} label="Bedtime" value={time(plan.bed)} />
      <Row icon={{ ios: 'alarm.fill', android: 'alarm' }} tint={color.wake} label="Wake-up" value={time(plan.wake)} />
      <Row icon={{ ios: 'sun.max.fill', android: 'light_mode' }} tint={color.brandLight} label="Light" value={range(plan.light)} />
      <Row icon={{ ios: 'sunglasses.fill', android: 'visibility_off' }} tint={color.ink3} label="Avoid light" value={range(plan.dark)} />
    </Group>
  );
}

function Row({ icon, tint, label, value }: { icon: SymbolViewProps['name']; tint: string; label: string; value: string }) {
  return (
    <View className="min-h-[52px] flex-row items-center gap-3 px-4">
      <View className="w-12 items-center">
        <SymbolView name={icon} size={20} tintColor={tint} />
      </View>
      <Text className="flex-1 font-ui-strong text-[16px] text-ink">{label}</Text>
      <Text className="font-ui-strong text-[16px] text-ink-2 tabular-nums">{value}</Text>
    </View>
  );
}
