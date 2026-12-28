import { describe, expect, it } from "vitest";
import { schedule, clock, latestStart, remaining, pilot, draft } from "@/lib/launch";

describe("planner", () => {
  it("wraps bedtime and wind-down around local midnight", () => {
    expect(schedule("07:00", 480, 60)).toEqual({
      start: 1320,
      bed: 1380,
      rise: 420,
    });
    expect(schedule("08:15", 480, 30)).toEqual({
      start: 1425,
      bed: 15,
      rise: 495,
    });
    expect(clock(15)).toBe("00:15");
  });
  it("does not display stale times after invalid input", () => {
    for (const input of ["", "25:10", "01:60", "07:00:00"])
      expect(schedule(input, 480, 60)).toBeNull();
  });
});
describe("partner pilot", () => {
  it("subtracts both licence and delivery time including fractional hours", () => {
    expect(remaining("990", "2", "75")).toBe(450);
    expect(remaining("390", "1,5", "80")).toBe(-120);
    expect(remaining("390", "0", "0")).toBe(0);
    expect(pilot.packFee / pilot.packSize).toBe(300);
  });
  it("rejects empty or negative values instead of suggesting a profit", () => {
    for (const value of ["", "-5", "1e4", "Infinity", "4.345", "1,2.1"])
      expect(remaining(value, "1", "80")).toBeNull();
  });
  it("does not turn a subject or body into extra recipients", () => {
    const url = new URL(draft("Request & invite", "a+b\n&cc=other"));
    expect(url.searchParams.get("body")).toBe("a+b\n&cc=other");
    expect(url.searchParams.has("cc")).toBe(false);
  });
});

it("finds the last episode start that protects wind-down", () => {
  expect(latestStart(1320, 45)).toBe("21:15");
  expect(latestStart(30, 45)).toBe("23:45");
  expect(latestStart(60, 60)).toBe("00:00");
});
