import { describe, expect, test } from "bun:test";
import { checkForUpdate, isNewer } from "../src/update";

function fakeFetch(version: string | null, status = 200): typeof fetch {
  return (async () => {
    if (version === null) throw new Error("network down");
    return new Response(JSON.stringify({ version }), { status });
  }) as unknown as typeof fetch;
}

describe("isNewer", () => {
  test("detects newer major, minor, patch", () => {
    expect(isNewer("2.3.0", "2.2.9")).toBe(true);
    expect(isNewer("2.2.2", "2.2.1")).toBe(true);
    expect(isNewer("3.0.0", "2.9.9")).toBe(true);
  });

  test("same or older is not newer", () => {
    expect(isNewer("2.2.1", "2.2.1")).toBe(false);
    expect(isNewer("2.2.0", "2.2.1")).toBe(false);
    expect(isNewer("1.9.9", "2.0.0")).toBe(false);
  });
});

describe("checkForUpdate", () => {
  test("reports available when registry is ahead", async () => {
    const res = await checkForUpdate("2.2.1", fakeFetch("2.2.2"));
    expect(res).toMatchObject({ current: "2.2.1", latest: "2.2.2", available: true });
    expect(res.error).toBeUndefined();
  });

  test("reports current when registry matches", async () => {
    const res = await checkForUpdate("2.2.1", fakeFetch("2.2.1"));
    expect(res).toMatchObject({ latest: "2.2.1", available: false });
  });

  test("reports error instead of throwing when the network fails", async () => {
    const res = await checkForUpdate("2.2.1", fakeFetch(null));
    expect(res.available).toBe(false);
    expect(res.error).toContain("network down");
  });

  test("reports error on non-200 registry response", async () => {
    const res = await checkForUpdate("2.2.1", fakeFetch("9.9.9", 500));
    expect(res.available).toBe(false);
    expect(res.error).toContain("500");
  });
});
