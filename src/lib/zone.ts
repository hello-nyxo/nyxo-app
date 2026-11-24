// Time zones as UTC offsets in minutes east (Helsinki in winter is 120, New York is -300).
// Nights keep the offset of the place they were slept in, so their times read as they were lived.

const MIN = 60 * 1000;

/** This device's offset at `at`. */
export const deviceOffset = (at = Date.now()) => -new Date(at).getTimezoneOffset();

/** A Date whose local fields (getHours, toLocaleTimeString…) read the wall clock at `offset`. */
export const wall = (ms: number, offset?: number) => new Date(offset === undefined ? ms : ms + (offset - deviceOffset(ms)) * MIN);

/** The clock difference in minutes, folded to the shorter way round (-12 h … +12 h). */
export const shortest = (minutes: number) => ((((minutes + 720) % 1440) + 1440) % 1440) - 720;

const formats = new Map<string, Intl.DateTimeFormat>();

/** The offset of an IANA time zone (as HealthKit records it) at `at`, if the engine knows the zone. */
export function offsetIn(timeZone: string, at: number): number | undefined {
  try {
    let format = formats.get(timeZone);
    if (!format) {
      format = new Intl.DateTimeFormat('en-US', { timeZone, hour12: false, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
      formats.set(timeZone, format);
    }
    const parts = format.formatToParts(at);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'));
    const minutes = Math.round((asUtc - Math.floor(at / MIN) * MIN) / MIN);
    return Number.isFinite(minutes) ? minutes : undefined;
  } catch {
    return undefined;
  }
}
