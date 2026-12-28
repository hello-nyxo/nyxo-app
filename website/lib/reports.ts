export type Night = {
  day: string;
  start: string;
  end: string;
  minutes: number;
};
export type Report = {
  through: string;
  days: 7 | 28;
  nights: Night[];
  source: "nyxo" | "cloud" | "example";
};
const dayMs = 86400000;
export const shift = (day: string, offset: number) =>
  new Date(Date.parse(day) + offset * dayMs).toISOString().slice(0, 10);
export const duration = (minutes: number) =>
  Math.floor(minutes / 60) +
  " h " +
  String(minutes % 60).padStart(2, "0") +
  " min";
const dateOK = (s: string) =>
  /^(19|20)\d\d-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  shift(s, 0) === s;
const clockOK = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const invalid = (): never => {
  throw new Error("Invalid sleep report");
};

export function parseReport(input: string): Report {
  if (input.length > 2000000) return invalid();
  const text = input.trim();
  if (text.startsWith("{")) return fromCloud(JSON.parse(text));
  const [header, ...lines] = text.split(/\r?\n/);
  const fields = header.split(",");
  const [, through, range] = fields;
  if (
    fields.length !== 3 ||
    fields[0] !== "Nyxo/1" ||
    !dateOK(through) ||
    !["7", "28"].includes(range)
  )
    return invalid();
  const days = range === "7" ? 7 : 28;
  if (!lines.length || lines.length > days) return invalid();
  const seen = new Set<string>();
  const nights = lines.map((line) => {
    const row = line.split(",");
    const [day, start, end, value] = row;
    if (
      row.length !== 4 ||
      !dateOK(day) ||
      seen.has(day) ||
      day > through ||
      day < shift(through, 1 - days) ||
      !clockOK(start) ||
      !clockOK(end) ||
      !/^\d{3}$/.test(value) ||
      +value < 120 ||
      +value > 900
    )
      return invalid();
    seen.add(day);
    return { day, start, end, minutes: +value };
  });
  return { through, days, nights, source: "nyxo" };
}

// Older Amplify listNights exports can contain nested account data. Only
// retain sleep intervals, require a single owner and reject incomplete pages.
function fromCloud(payload: {
  data?: { listNights?: { items?: unknown[]; nextToken?: string } };
}): Report {
  const page = payload.data?.listNights;
  if (
    !page ||
    page.nextToken ||
    !Array.isArray(page.items) ||
    !page.items.length ||
    page.items.length > 5000
  )
    return invalid();
  const owners = new Set<string>();
  const groups = new Map<string, [number, number][]>();
  const local = (t: number) => {
    const d = new Date(t);
    const two = (v: number) => String(v).padStart(2, "0");
    return {
      day: [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join("-"),
      time: two(d.getHours()) + ":" + two(d.getMinutes()),
      hour: d.getHours(),
    };
  };
  for (const raw of page.items) {
    if (!raw || typeof raw !== "object") return invalid();
    const { userId, value, startDate, endDate } = raw as Record<
      string,
      unknown
    >;
    if (
      typeof userId !== "string" ||
      !userId.trim() ||
      typeof value !== "string" ||
      !["InBed", "Awake", "Asleep"].includes(value)
    )
      return invalid();
    owners.add(userId);
    if (owners.size !== 1) return invalid();
    if (value !== "Asleep") continue;
    const iso = (v: unknown) =>
      typeof v === "string" &&
      dateOK(v.slice(0, 10)) &&
      /T\d\d:\d\d.*(Z|[+-]\d\d:\d\d)$/.test(v)
        ? Date.parse(v)
        : NaN;
    const a = iso(startDate),
      b = iso(endDate);
    if (!(a < b) || b - a > dayMs) return invalid();
    const date = local(b);
    const key = shift(date.day, date.hour >= 12 ? 1 : 0);
    const list = groups.get(key) ?? [];
    list.push([a, b]);
    groups.set(key, list);
  }
  const nights: Night[] = [];
  for (const [day, list] of groups) {
    list.sort((a, b) => a[0] - b[0]);
    let right = list[0][0],
      total = 0;
    for (const [a, b] of list) {
      total += Math.max(0, b - Math.max(a, right));
      right = Math.max(right, b);
    }
    const minutes = Math.round(total / 60000);
    if (minutes >= 120 && minutes <= 900)
      nights.push({
        day,
        start: local(list[0][0]).time,
        end: local(right).time,
        minutes,
      });
  }
  if (!nights.length) return invalid();
  const through = nights
    .map((n) => n.day)
    .sort()
    .at(-1)!;
  return {
    through,
    days: 28,
    source: "cloud",
    nights: nights.filter((n) => n.day >= shift(through, -27)),
  };
}

export function summary(report: Report, days: number, offset = 0) {
  const dates = Array.from({ length: days }, (_, i) =>
    shift(report.through, -i - offset),
  );
  const rows = dates.map((day) => ({
    day,
    night: report.nights.find((n) => n.day === day),
  }));
  const nights = rows.flatMap((row) => (row.night ? [row.night] : []));
  const mean = nights.length
    ? Math.round(nights.reduce((s, n) => s + n.minutes, 0) / nights.length)
    : null;
  return { rows, mean, count: nights.length };
}

export function example(index: number): Report {
  const through = "2026-12-20";
  const nights = Array.from({ length: 28 }, (_, i) => {
    const start = (1330 + index * 75 + ((i * 47) % 110)) % 1440;
    const minutes = 380 + ((i * 19 + index * 23) % 124);
    const clock = (n: number) =>
      String(Math.floor(n / 60) % 24).padStart(2, "0") +
      ":" +
      String(n % 60).padStart(2, "0");
    return {
      day: shift(through, -i),
      start: clock(start),
      end: clock(start + minutes + 14),
      minutes,
    };
  }).filter((_, i) => i % 11 !== index + 2);
  return { through, days: 28, nights, source: "example" };
}
