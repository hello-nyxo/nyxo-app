export const pilot = {
  fee: 390,
  places: 25,
  suggested: 990,
  packFee: 3000,
  packSize: 10,
};
export const inbox =
  process.env.NEXT_PUBLIC_NYXO_CONTACT || "perttu@lahteenlahti.com";

export function draft(subject: string, body: string) {
  return `mailto:${inbox}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function remaining(price: string, hours: string, cost: string) {
  const values = [price, hours, cost];
  if (!values.every((x) => /^\d{1,6}(?:[.,]\d{1,2})?$/.test(x))) return null;
  const [sale, time, rate] = values.map((x) => Number(x.replace(",", ".")));
  return Math.round((sale - pilot.fee - time * rate) * 100) / 100;
}

export function schedule(wake: string, duration: number, buffer: number) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(wake)) return null;
  const [hours, minutes] = wake.split(":").map(Number);
  const rise = hours * 60 + minutes;
  const bed = (rise + 1440 - duration) % 1440;
  return { rise, bed, start: (bed + 1440 - buffer) % 1440 };
}

export function clock(minutes: number) {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
}

// A local wall-clock deadline, including episodes that start before midnight.
export function latestStart(windDown: number, length: number) {
  return clock((windDown - length + 1440) % 1440);
}
