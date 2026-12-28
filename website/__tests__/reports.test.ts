import { describe, expect, it } from "vitest";
import { parseReport, summary } from "../lib/reports";
const row = "2026-03-29,23:30,07:30,415";
const head = "Nyxo/1,2026-03-29,28\n";
const cloud = (records: unknown[], nextToken?: string) =>
  JSON.stringify({ data: { listNights: { items: records, nextToken } } });
const segment = {
  value: "Asleep",
  startDate: "2026-03-27T23:00:00Z",
  endDate: "2026-03-28T05:30:00Z",
  userId: "private-user",
  user: { email: "private" },
};
describe("coach reports", () => {
  it("counts missing dates separately from sleep across DST", () => {
    const r = parseReport(head + row + "\n2026-03-22,23:30,07:30,480");
    expect(summary(r, 7)).toMatchObject({ mean: 415, count: 1 });
    expect(summary(r, 7, 7)).toMatchObject({ mean: 480, count: 1 });
    expect(summary(r, 28).rows).toHaveLength(28);
  });
  it("does not display zero for a week without nights", () => {
    expect(summary(parseReport(head + row), 7, 7).mean).toBeNull();
  });
  it.each([
    head,
    head + row + "\n" + row,
    head + row.replace("23:30", "25:30"),
    head + row.replace("03-29", "02-30"),
    head + row.replace("03-29", "03-30"),
    head + row.replace("415", "950"),
    head + row + ",extra",
  ])("rejects malformed or duplicate rows", (input) =>
    expect(() => parseReport(input)).toThrow(),
  );
  it("deduplicates overlapping wearable intervals and drops account data", () => {
    const r = parseReport(
      cloud([
        segment,
        segment,
        { ...segment, value: "InBed" },
        {
          ...segment,
          startDate: "2026-03-28T05:00:00Z",
          endDate: "2026-03-28T06:00:00Z",
        },
      ]),
    );
    expect(summary(r, 28).mean).toBe(420);
    expect(JSON.stringify(r)).not.toContain("private");
  });
  it("rejects partial, mixed-client and in-bed-only exports", () => {
    for (const data of [
      cloud([segment], "more"),
      cloud([segment, { ...segment, userId: "second" }]),
      cloud([{ ...segment, value: "InBed" }]),
    ])
      expect(() => parseReport(data)).toThrow();
  });
});
