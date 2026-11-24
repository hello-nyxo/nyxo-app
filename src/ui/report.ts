import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

import type { Night } from '@/health/night';
import { reportHtml } from '@/health/report';
import { healthName } from '@/health/use-health';

async function share(nights: Night[], naps: Night[], count: number) {
  try {
    const { uri } = await Print.printToFileAsync({ html: reportHtml({ nights, naps, count, source: healthName }) });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Sleep report' });
  } catch (e) {
    Alert.alert('Report failed', String(e));
  }
}

/** Asks which range, then makes a PDF of it on the phone and opens the share sheet. */
export function askForReport(nights: Night[], naps: Night[]) {
  Alert.alert('Sleep report', undefined, [
    { text: 'Last 30 days', onPress: () => share(nights, naps, 30) },
    { text: 'Last 90 days', onPress: () => share(nights, naps, 90) },
    { text: 'Cancel', style: 'cancel' },
  ]);
}
