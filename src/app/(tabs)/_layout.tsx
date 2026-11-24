import { NativeTabs } from 'expo-router/native-tabs';

import { useSettings } from '@/settings';
import { color } from '@/ui/theme';

export default function TabsLayout() {
  // Times are formatted as screens render, so a new clock format redraws the tabs from scratch.
  const { clock } = useSettings();
  return (
    <NativeTabs key={clock} tintColor={color.brandLight} backgroundColor={color.night} indicatorColor={color.raised}>
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="moon.zzz.fill" md="bedtime" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="trends">
        <NativeTabs.Trigger.Label>Trends</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.bar.xaxis" md="bar_chart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="coaching">
        <NativeTabs.Trigger.Label>Coaching</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book.pages.fill" md="menu_book" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
