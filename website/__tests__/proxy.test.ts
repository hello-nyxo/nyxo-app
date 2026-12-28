import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import proxy from "../proxy";

function visit(path: string, language: string, cookie?: string) {
  const headers = new Headers({ "accept-language": language });
  if (cookie) headers.set("cookie", `NEXT_LOCALE=${cookie}`);
  return proxy(new NextRequest(`https://nyxo.app${path}`, { headers })).headers.get("location");
}

describe("proxy", () => {
  it("keeps a Finnish browser on an English blog post", () => {
    expect(visit("/blog/nba-oura-ring", "fi")).toBeNull();
    expect(visit("/blog/nba-oura-ring", "en", "fi")).toBeNull();
  });

  it("keeps an English browser on a Finnish blog post", () => {
    expect(visit("/fi/blog/some-post", "en")).toBeNull();
  });

  it("still picks the language on every other page", () => {
    expect(visit("/", "fi")).toBe("https://nyxo.app/fi");
    expect(visit("/blog", "fi")).toBe("https://nyxo.app/fi/blog");
    expect(visit("/partners", "fi")).toBe("https://nyxo.app/fi/partners");
    expect(visit("/blog", "en")).toBeNull();
  });
});
