import { useState } from 'react';
import { Alert } from 'react-native';

import { addSampleData } from '@/sample';

import { PrimaryButton } from './button';

/** Development builds only: fills Health with a month of sample data, reporting progress and failure. */
export function SampleButton() {
  const [busy, setBusy] = useState(false);
  return (
    <PrimaryButton
      label={busy ? 'Adding sample data…' : 'Add sample data'}
      quiet
      onPress={async () => {
        if (busy) return;
        setBusy(true);
        try {
          await addSampleData();
        } catch (e) {
          Alert.alert('Sample data failed', String(e));
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}
