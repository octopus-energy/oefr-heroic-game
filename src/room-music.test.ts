import { describe, expect, it } from "vitest";
import { roomMusic } from "./room-music";

describe("roomMusic", () => {
  it("settles back to calm whenever no fight is active", () => {
    expect(roomMusic("goudron")).toEqual({ key: "music-goudron-1", crossfadeMs: 2500 });
  });

  it.each(["combat", "prison"] as const)("rises to medium for every %s fight", (role) => {
    expect(roomMusic("brumes", role)).toEqual({ key: "music-brumes-2", crossfadeMs: 800 });
  });

  it.each(["elite", "coeur"] as const)("reaches high intensity quickly for %s", (role) => {
    expect(roomMusic("cendres", role)).toEqual({ key: "music-cendres-3", crossfadeMs: 500 });
  });
});
