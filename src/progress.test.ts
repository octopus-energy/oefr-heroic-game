import { describe, expect, it } from "vitest";
import {
  isUnlocked,
  levelShape,
  loadSave,
  selectedCompanion,
  type Save,
  type UrlFlags,
} from "./progress";
import { TERRITORY_ORDER } from "./territories";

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

it("opens one more Brèche per liberation, not per checkpoint or rescue", () => {
  const s = save({ goudron: 2 });
  s.companions.push("methis");
  for (const [i, id] of TERRITORY_ORDER.entries()) {
    expect(TERRITORY_ORDER.filter((t) => isUnlocked(s, t))).toEqual(
      TERRITORY_ORDER.slice(0, i + 1),
    );
    s.liberated.push(id);
  }
  expect(TERRITORY_ORDER.every((t) => isUnlocked(s, t))).toBe(true);
});

describe("Sanctuary companion", () => {
  it("starts solo, then keeps the first rescue until the player switches", () => {
    const s = save({});
    expect(selectedCompanion(s, false)).toBeUndefined();
    s.companions.push("methis", "sol");
    expect(selectedCompanion(s, false)).toBe("methis");
    s.selectedCompanion = "sol";
    s.companions.push("tiede");
    expect(selectedCompanion(s, false)).toBe("sol");
  });

  it("does not grant an admin-only pick in normal play", () => {
    const s = save({});
    s.selectedCompanion = "ondine";
    expect(selectedCompanion(s, true)).toBe("ondine");
    expect(selectedCompanion(s, false)).toBeUndefined();
  });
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
