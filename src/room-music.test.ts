import { describe, expect, it } from "vitest";
import { roomMusic } from "./room-music";

describe("roomMusic", () => {
  it("keeps the first tier through the first combat", () => {
    expect(roomMusic("goudron", "entree", 0)).toBe("music-goudron-1");
    expect(roomMusic("goudron", "combat", 1)).toBe("music-goudron-1");
  });

  it("rises with depth and tops out in the Cœur", () => {
    expect(roomMusic("goudron", "combat", 3)).toBe("music-goudron-2");
    expect(roomMusic("goudron", "elite", 4)).toBe("music-goudron-2");
    expect(roomMusic("goudron", "coeur", 5)).toBe("music-goudron-3");
  });
});
