import { AppState } from 'react-native';
import BootSplash from 'react-native-bootsplash';

// The native splash (plugins/with-bootsplash.ts) stays over the React root until `hideSplash()`,
// so launch never shows an empty Today that fills in a moment later.

/** If nothing reports ready (a thrown render, Health never answering), reveal the app anyway. */
const MAX_VISIBLE_MS = 4000;

let requested = false;

export function hideSplash() {
  if (requested) return;
  requested = true;
  // On the frame after the caller's commit, so the fade reveals a painted screen.
  requestAnimationFrame(() => {
    BootSplash.hide({ fade: true }).catch(() => {});
  });
}

/** Arms the ceiling. Called once from the root module. */
export function armSplashTimeout() {
  setTimeout(hideSplash, MAX_VISIBLE_MS);
  // Android can recreate the activity, and its splash, while JS stays alive.
  if (process.env.EXPO_OS === 'android') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active' && requested) BootSplash.hide({ fade: true }).catch(() => {});
    });
  }
}
