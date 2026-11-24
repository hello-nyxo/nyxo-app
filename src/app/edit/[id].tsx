import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';

import { correct, getCorrections, resetCorrection } from '@/health/corrections';
import { day, duration, time } from '@/health/night';
import { findSession, useHealth } from '@/health/use-health';
import { PrimaryButton } from '@/ui/button';
import { Group } from '@/ui/cards';
import { color } from '@/ui/theme';
import { TimeField } from '@/ui/time-field';

const H = 3600 * 1000;

/** Correct a night: times in both directions, awake stretches, nap or night, join or split. Health is never changed. */
export default function EditSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const health = useHealth();
  const night = findSession(health, id);
  if (!night) return null;

  const c = getCorrections()[id] ?? {};
  const awake = c.awake ?? [];
  // The session right after this one, if it's close enough to be the same sleep.
  const next = [...health.nights, ...health.naps].filter((n) => n.start > night.end && n.start - night.end < 8 * H).sort((a, b) => a.start - b.start)[0];
  const middle = night.start + (night.end - night.start) / 2;

  return (
    <ScrollView className="flex-1 bg-night" contentContainerClassName="gap-6 px-4 pb-12 pt-8">
      <View className="gap-1 px-1">
        <Text className="font-title text-[22px] text-ink">{day(night.end, night.offset)}</Text>
        <View className="flex-row items-center gap-1.5">
          <SymbolView name={{ ios: 'applewatch', android: 'watch' }} size={14} tintColor={color.ink3} />
          <Text className="font-ui-strong text-[14px] text-ink-3">{night.source}</Text>
          <Text className="font-ui-strong text-[14px] text-ink-2 tabular-nums"> · {duration(night.asleep)}</Text>
        </View>
      </View>

      <Group>
        <Row label="Bedtime">
          <TimeField value={night.start} offset={night.offset} onChange={(t) => correct(id, { start: t })} />
        </Row>
        <Row label="Wake-up">
          <TimeField value={night.end} offset={night.offset} onChange={(t) => correct(id, { end: t })} />
        </Row>
      </Group>

      <Group>
        {awake.map(([from, to], i) => (
          <Row key={i} label="Awake" icon={{ ios: 'minus.circle.fill', android: 'remove_circle' }} onIcon={() => correct(id, { awake: awake.filter((_, j) => j !== i) })}>
            <View className="flex-row items-center gap-1.5">
              <TimeField value={from} offset={night.offset} onChange={(t) => correct(id, { awake: awake.map((a, j) => (j === i ? [t, Math.max(to, t + 60000)] : a)) })} />
              <Text className="text-ink-3">–</Text>
              <TimeField value={to} offset={night.offset} onChange={(t) => correct(id, { awake: awake.map((a, j) => (j === i ? [Math.min(from, t - 60000), t] : a)) })} />
            </View>
          </Row>
        ))}
        <Action label="Mark time awake" icon={{ ios: 'plus.circle.fill', android: 'add_circle' }} onPress={() => correct(id, { awake: [...awake, [middle, middle + 0.5 * H]] })} />
      </Group>

      <Group>
        <Row label="Nap">
          <Switch
            value={night.kind === 'nap'}
            onValueChange={(nap) => correct(id, { kind: nap ? 'nap' : 'night' })}
            trackColor={{ true: color.wake, false: color.raised }}
          />
        </Row>
        {next ? (
          <Action
            label={`Join with ${time(next.start, next.offset)}`}
            icon={{ ios: 'arrow.triangle.merge', android: 'merge' }}
            onPress={() => correct(id, { merge: true })}
          />
        ) : null}
        {c.merge ? <Action label="Separate again" icon={{ ios: 'arrow.uturn.backward', android: 'undo' }} onPress={() => correct(id, { merge: undefined })} /> : null}
        <Action label={`Split at ${time(middle, night.offset)}`} icon={{ ios: 'scissors', android: 'content_cut' }} onPress={() => correct(id, { split: [...(c.split ?? []), middle] })} />
      </Group>

      {night.edited ? (
        <PrimaryButton
          label="Back to recorded"
          quiet
          onPress={() => {
            resetCorrection(id);
            router.back();
          }}
        />
      ) : null}
    </ScrollView>
  );
}

type Icon = React.ComponentProps<typeof SymbolView>['name'];

function Row({ label, children, icon, onIcon }: { label: string; children: ReactNode; icon?: Icon; onIcon?: () => void }) {
  return (
    <View className="min-h-[56px] flex-row items-center gap-3 px-4 py-2">
      {icon ? (
        <Pressable onPress={onIcon} hitSlop={8}>
          <SymbolView name={icon} size={22} tintColor={color.wake} />
        </Pressable>
      ) : null}
      <Text className="flex-1 font-ui-strong text-[16px] text-ink">{label}</Text>
      {children}
    </View>
  );
}

function Action({ label, icon, onPress }: { label: string; icon: Icon; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="min-h-[56px] flex-row items-center gap-3 px-4 active:opacity-60">
      <SymbolView name={icon} size={22} tintColor={color.brandLight} />
      <Text className="flex-1 font-ui-strong text-[16px] text-brand-light">{label}</Text>
    </Pressable>
  );
}
