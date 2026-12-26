import { clock, schedule } from "./launch";

// Floating local time keeps the planned hour when the phone changes zones.
// The browser creates the download. No calendar credentials or server requests.
export function windDownCalendar(
  wake: string,
  duration: number,
  buffer: number,
  locale: string,
  now = new Date(),
) {
  const plan = schedule(wake, duration, buffer);
  if (!plan || !Number.isInteger(duration) || duration < 240 || duration > 720 ||
    ![15,30,45,60,90].includes(buffer)) return null;

  const first = new Date(now);
  first.setHours(Math.floor(plan.start / 60), plan.start % 60, 0, 0);
  if (first <= now) first.setDate(first.getDate() + 1);
  const two = (n: number) => String(n).padStart(2, "0");
  const date = first.getFullYear() + two(first.getMonth()+1) + two(first.getDate());
  const localStart = date + "T" + clock(plan.start).replace(":", "") + "00";
  const stamp = now.toISOString().replace(/[-:]/g,"").split(".")[0] + "Z";
  const fi = locale === "fi";
  const title = fi ? "Nyxo · Rauhoitu iltaan" : "Nyxo · Wind down";
  const body = fi ? `Nukkumaan ${clock(plan.bed)}. Herätys ${wake}.` :
    `Bedtime ${clock(plan.bed)}. Wake up ${wake}.`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Fenrir Digital Oy//Nyxo//"+(fi?"FI":"EN"),
    "BEGIN:VEVENT",
    "UID:wind-down-"+localStart+"-"+buffer+"-"+plan.rise+"@nyxo.app",
    "DTSTAMP:"+stamp,
    "DTSTART:"+localStart,
    "DURATION:PT"+buffer+"M",
    "RRULE:FREQ=DAILY;COUNT=7",
    "CLASS:PRIVATE",
    "TRANSP:TRANSPARENT",
    "SUMMARY:"+title,
    "DESCRIPTION:"+body,
    "URL:https://nyxo.app/"+(fi?"fi/":"")+"#iphone",
    "BEGIN:VALARM",
    "TRIGGER:PT0S",
    "ACTION:DISPLAY",
    "DESCRIPTION:"+title,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
