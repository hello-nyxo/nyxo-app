// A sleep report to share with a doctor: one HTML page, printed to PDF by expo-print.
// Plain facts in a doctor's units, no scores, no verdicts.
import { metrics } from '@/coaching/recommend';
import { wall } from '@/lib/zone';

import { duration, shortDay, time, totals, type Night } from './night';

const H = 3600 * 1000;
const avg = (xs: (number | undefined)[]) => {
  const v = xs.filter((x): x is number => x !== undefined);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined;
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const or = (v: number | undefined, f: (v: number) => string) => (v === undefined ? '–' : f(v));

/** Average clock time of moments, around 18:00 so midnight doesn't split bedtimes. */
function clock(moments: { at: number; offset: number }[], pivot: number) {
  const hours = moments.map(({ at, offset }) => {
    const d = wall(at, offset);
    return (d.getHours() + d.getMinutes() / 60 - pivot + 24) % 24;
  });
  const mean = avg(hours);
  if (mean === undefined) return '–';
  return time(new Date(2026, 0, 1, pivot).getTime() + mean * H);
}

/** Nightly time asleep as an inline SVG bar chart, with a line at 7 hours. */
function chart(nights: Night[]) {
  const width = 680;
  const height = 120;
  const max = 10 * H;
  const step = width / Math.max(nights.length, 1);
  const bar = Math.max(2, step - 2);
  const y7 = height - (7 * H * height) / max;
  const bars = nights
    .map((n, i) => {
      const h = (Math.min(n.asleep, max) * height) / max;
      return `<rect x="${(i * step).toFixed(1)}" y="${(height - h).toFixed(1)}" width="${bar.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="#1C1C1E"/>`;
    })
    .join('');
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${bars}<line x1="0" x2="${width}" y1="${y7}" y2="${y7}" stroke="#999" stroke-dasharray="3 3"/><text x="${width - 2}" y="${y7 - 4}" font-size="9" text-anchor="end" fill="#777">7 h</text></svg>`;
}

/**
 * The report for the latest `count` days of `nights` (newest first) and `naps`.
 * `source` names the health store, for the footer.
 */
export function reportHtml({ nights, naps, count, source, now = Date.now() }: { nights: Night[]; naps: Night[]; count: number; source: string; now?: number }) {
  const since = now - count * 24 * H;
  const range = nights.filter((n) => n.end > since);
  const oldest = [...range].reverse();
  const napCount = naps.filter((n) => n.end > since).length;
  const m = metrics(range);
  const inBed = avg(range.map((n) => n.end - n.start));
  const awake = avg(range.map((n) => totals(n).awake ?? 0));
  const sources = [...new Set(range.map((n) => n.source))].join(', ');

  const rows: [string, string][] = [
    ['Time asleep', or(avg(range.map((n) => n.asleep)), duration)],
    ['Time in bed', or(inBed, duration)],
    ['Awake during the night', or(awake, duration)],
    ['Sleep efficiency', or(m?.efficiency, (v) => `${Math.round(v * 100)}%`)],
    ['Bedtime', clock(range.map((n) => ({ at: n.start, offset: n.offset })), 18)],
    ['Wake-up', clock(range.map((n) => ({ at: n.end, offset: n.offset })), 0)],
    ['Bedtime variation (SD)', or(m?.consistency, (v) => `±${duration(v * H)}`)],
    ['Weekend shift (social jet lag)', or(m?.jetlag, (v) => duration(v * H))],
    ['Heart rate asleep', or(avg(range.map((n) => n.hr?.avg)), (v) => `${Math.round(v)} bpm`)],
    ['Resting heart rate', or(avg(range.map((n) => n.resting)), (v) => `${Math.round(v)} bpm`)],
    ['Heart rate variability', or(avg(range.map((n) => n.hrv)), (v) => `${Math.round(v)} ms`)],
    ['Breathing rate asleep', or(avg(range.map((n) => n.respiratory)), (v) => `${v.toFixed(1)} /min`)],
    ['Blood oxygen asleep', or(avg(range.map((n) => n.spo2)), (v) => `${Math.round(v)}%`)],
    ['Breathing disturbances', or(avg(range.map((n) => n.disturbances)), (v) => `${v.toFixed(1)} /h`)],
    ['Naps', String(napCount)],
  ];

  const nightRows = range
    .map((n) => {
      const t = totals(n);
      const cells = [
        shortDay(n.end, n.offset),
        `${time(n.start, n.offset)}–${time(n.end, n.offset)}`,
        duration(n.asleep),
        duration(t.awake ?? 0),
        or(n.hr?.avg, (v) => String(v)),
        or(n.hrv, (v) => String(v)),
        or(n.respiratory, (v) => v.toFixed(1)),
        or(n.spo2, (v) => String(v)),
        or(n.temperature, (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`),
      ];
      return `<tr>${cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`;
    })
    .join('');

  const from = oldest[0] ? shortDay(oldest[0].end, oldest[0].offset) : '–';
  const to = range[0] ? shortDay(range[0].end, range[0].offset) : '–';
  const made = new Date(now).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  @page { margin: 18mm 14mm; }
  body { font: 11px -apple-system, Roboto, Helvetica, sans-serif; color: #111; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  h2 { font-size: 13px; margin: 22px 0 8px; }
  .muted { color: #666; }
  table { border-collapse: collapse; width: 100%; }
  td, th { padding: 4px 6px; border-bottom: 1px solid #e5e5e5; text-align: left; }
  th { font-weight: 600; color: #444; }
  .summary td:last-child { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
  .nights td { font-variant-numeric: tabular-nums; }
  footer { margin-top: 20px; color: #777; font-size: 9px; }
  </style></head><body>
  <h1>Sleep report</h1>
  <div class="muted">${esc(from)} – ${esc(to)} · ${range.length} nights recorded · ${esc(sources || source)}</div>
  <h2>Averages</h2>
  <table class="summary">${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
  <h2>Time asleep per night</h2>
  ${chart(oldest)}
  <h2>Nights</h2>
  <table class="nights"><tr><th>Morning</th><th>In bed</th><th>Asleep</th><th>Awake</th><th>HR</th><th>HRV</th><th>Breaths/min</th><th>SpO₂ %</th><th>Temp °C</th></tr>${nightRows}</table>
  <footer>Made with Nyxo on ${esc(made)} from ${esc(source)}. Times are local to where each night was slept. Wrist temperature is the change from this person's usual night. Nyxo is not a medical device.</footer>
  </body></html>`;
}
