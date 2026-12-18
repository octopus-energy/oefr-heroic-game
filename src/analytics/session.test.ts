import { describe, expect, it } from "vitest";
import { Attempts, countBucket, minutesBucket, PlayClock, type KeyValueStore } from "./session";

const memoryStore = (): KeyValueStore => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

describe("buckets", () => {
  it("buckets counts", () => {
    expect([0, 1, 2, 4, 5, 12].map(countBucket)).toEqual(["1", "1", "2", "4", "5+", "5+"]);
  });

  it("buckets minutes, lower bound inclusive", () => {
    const m = 60_000;
    expect([0, m - 1, m, 5 * m, 15 * m, 30 * m, 60 * m].map(minutesBucket)).toEqual([
      "<1",
      "<1",
      "1-5",
      "5-15",
      "15-30",
      "30-60",
      "60+",
    ]);
  });
});

describe("Attempts", () => {
  it("counts attempts per level and resets on clear", () => {
    const a = new Attempts(memoryStore());
    expect([a.start("cendres-2"), a.start("cendres-2"), a.start("goudron-1")]).toEqual([1, 2, 1]);
    expect(a.clear("cendres-2")).toBe(2);
    expect(a.start("cendres-2")).toBe(1);
  });

  it("keeps attempts across instances through the store", () => {
    const s = memoryStore();
    new Attempts(s).start("brumes-3");
    expect(new Attempts(s).start("brumes-3")).toBe(2);
    expect(s.getItem("constantine-attempts-v1")).toBe('{"brumes-3":2}');
  });

  it("survives a store that throws", () => {
    const broken: KeyValueStore = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const a = new Attempts(broken);
    expect([a.start("x-1"), a.start("x-1")]).toEqual([1, 2]);
  });
});

describe("PlayClock", () => {
  it("counts only active time", () => {
    let t = 0;
    const c = new PlayClock(() => t);
    t = 1000;
    c.pause();
    c.pause();
    t = 5000;
    c.resume();
    c.resume();
    t = 7000;
    expect(c.elapsed()).toBe(3000);
  });
});
