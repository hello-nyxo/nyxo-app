import { Link } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, Text, View } from 'react-native';

import { METRICS, unusual, type MetricKey } from '@/health/explain';
import type { Night } from '@/health/night';

import { Group, Heading } from './cards';
import { explain } from './stat';
import { color } from './theme';

const VITALS: { key: MetricKey & keyof Night; icon: SymbolViewProps['name'] }[] = [
  { key: 'respiratory', icon: { ios: 'lungs.fill', android: 'air' } },
  { key: 'spo2', icon: { ios: 'drop.fill', android: 'water_drop' } },
  { key: 'temperature', icon: { ios: 'thermometer.medium', android: 'thermostat' } },
  { key: 'disturbances', icon: { ios: 'waveform.path', android: 'airwave' } },
];

/** The night's vitals that were measured, each against your normal. */
function measured(night: Night, nights: Night[]) {
  return VITALS.flatMap((v) => {
    const value = night[v.key] as number | undefined;
    return value === undefined ? [] : [{ ...v, value, off: unusual(v.key, value, nights) }];
  });
}

function Row({ night, vital }: { night: Night; vital: ReturnType<typeof measured>[number] }) {
  const m = METRICS[vital.key];
  return (
    <Link href={explain(vital.key, night.id)} asChild>
      <Pressable className="min-h-[52px] flex-row items-center gap-3 px-4 active:opacity-60">
        <View className="w-12 items-center">
          <SymbolView name={vital.icon} size={19} tintColor={vital.off ? color.wake : color.brandLight} />
        </View>
        <Text className="flex-1 font-ui-strong text-[16px] text-ink">{m.title}</Text>
        {vital.off ? <View className="size-2 rounded-full" style={{ backgroundColor: color.wake }} /> : null}
        <Text className="font-ui-strong text-[16px] text-ink-2 tabular-nums">{m.format(vital.value)}</Text>
      </Pressable>
    </Link>
  );
}

/** Night screen: every vital measured that night. A warm dot marks one far from your normal. */
export function VitalsGroup({ night, nights }: { night: Night; nights: Night[] }) {
  const rows = measured(night, nights);
  if (!rows.length) return null;
  return (
    <View className="gap-3">
      <Heading>Vitals</Heading>
      <Group>
        {rows.map((v) => (
          <Row key={v.key} night={night} vital={v} />
        ))}
      </Group>
    </View>
  );
}

/** Today: only the vitals that were far from your normal last night, so a quiet night stays quiet. */
export function UnusualVitals({ night, nights }: { night: Night; nights: Night[] }) {
  const rows = measured(night, nights).filter((v) => v.off);
  if (!rows.length) return null;
  return (
    <Group>
      {rows.map((v) => (
        <Row key={v.key} night={night} vital={v} />
      ))}
    </Group>
  );
}
