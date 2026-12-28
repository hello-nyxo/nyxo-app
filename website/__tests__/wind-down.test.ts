import { describe, expect, it } from "vitest";
import { windDownCalendar } from "@/lib/wind-down";

describe("seven wind-down reminders", () => {
  it("uses the next local time and includes a single private recurring event", () => {
    const file = windDownCalendar("07:00",480,60,"en",new Date(2026,11,31,21,59));
    expect(file).toContain("DTSTART:20261231T220000\r\n");
    expect(file).toContain("RRULE:FREQ=DAILY;COUNT=7");
    expect(file).toContain("CLASS:PRIVATE");
    expect(file).toContain("TRIGGER:PT0S");
    expect(file).toContain("DESCRIPTION:Bedtime 23:00. Wake up 07:00.");
    expect(file?.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(file?.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(file?.split("\r\n").every(s=>new TextEncoder().encode(s).length<=75)).toBe(true);
  });
  it("moves a passed reminder to tomorrow, including year rollover", () => {
    expect(windDownCalendar("07:00",480,60,"fi",new Date(2026,11,31,22,10)))
      .toContain("DTSTART:20270101T220000");
  });
  it("handles a wind-down that crosses midnight", () => {
    const file=windDownCalendar("08:15",480,30,"fi",new Date(2026,2,28,12));
    expect(file).toContain("DTSTART:20260328T234500");
    expect(file).toContain("DURATION:PT30M");
    expect(file).toContain("Nukkumaan 00:15. Herätys 08:15.");
    expect(file).toContain("https://nyxo.app/fi/#iphone");
  });
  it("does not export invalid times or durations", () => {
    expect(windDownCalendar("28:05",480,60,"fi")).toBeNull();
    expect(windDownCalendar("07:00",NaN,60,"en")).toBeNull();
    expect(windDownCalendar("07:00",500,-1,"en")).toBeNull();
  });
});
