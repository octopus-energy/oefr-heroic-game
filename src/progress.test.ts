import { describe, expect, it } from "vitest";
import { levelShape, loadSave, type Save, type UrlFlags } from "./progress";

const noFlags: UrlFlags = {
  territory: null,
  wave: null,
  room: null,
  seed: null,
  admin: false,
  reduce: false,
};

const save = (palier: Save["palier"]): Save => ({
  v: 1,
  liberated: [],
  palier,
  companions: [],
  seve: 0,
  eclat: 0,
  seen: [],
});

describe("levelShape", () => {
  it("starts a full level with no palier", () => {
    expect(levelShape(save({}), "goudron", noFlags)).toEqual({ kind: "full" });
  });

  it("resumes at the Cœur after the Élite", () => {
    expect(levelShape(save({ goudron: 2 }), "goudron", noFlags)).toEqual({
      kind: "short",
      to: "coeur",
    });
  });

  it("reads an old 3-wave save at palier 2 as the Élite beaten", () => {
    const store = new Map([
      ["constantine-faille-v1", '{"v":1,"palier":{"goudron":2},"liberated":[]}'],
    ]);
    const w = globalThis as unknown as { window?: unknown };
    w.window = { localStorage: { getItem: (k: string) => store.get(k) ?? null } };
    try {
      expect(levelShape(loadSave(), "goudron", noFlags)).toEqual({ kind: "short", to: "coeur" });
    } finally {
      delete w.window;
    }
  });

  it("lets ?room= pick a short level", () => {
    expect(levelShape(save({}), "goudron", { ...noFlags, room: "prison" })).toEqual({
      kind: "short",
      to: "prison",
    });
  });
});
