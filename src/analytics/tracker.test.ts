import { beforeEach, describe, expect, it } from "vitest";
import type { AnalyticsEvents, EventName } from "./events";
import { Attempts, PlayClock } from "./session";
import type { Sink } from "./sink";
import { RunTracker } from "./tracker";

describe("RunTracker", () => {
  let t: number;
  let sent: [EventName, AnalyticsEvents[EventName]][];
  let tr: RunTracker;

  beforeEach(() => {
    t = 0;
    sent = [];
    const sink: Sink = (name, props) => void sent.push([name, props]);
    tr = new RunTracker(sink, new Attempts(null), new PlayClock(() => t));
  });

  it("tracks a run: enter, two tries at wave 1, clear, liberate", () => {
    tr.enter("cendres", 1);
    tr.waveStart("cendres", 1);
    tr.defeat("cendres", 1, "player");
    tr.enter("cendres", 1); // retry after R
    tr.waveStart("cendres", 1);
    tr.waveCleared("cendres", 1);
    t = 6 * 60_000;
    tr.liberated("cendres");
    expect(sent).toEqual([
      ["territory_enter", { territory: "cendres", wave: 1 }],
      ["wave_start", { level: "cendres-1", attempt: "1" }],
      ["defeat", { level: "cendres-1", cause: "player" }],
      ["territory_enter", { territory: "cendres", wave: 1 }],
      ["wave_start", { level: "cendres-1", attempt: "2" }],
      ["wave_cleared", { level: "cendres-1", attempts: "2" }],
      ["liberated", { territory: "cendres", minutes: "5-15" }],
    ]);
  });

  it("times liberation from the first entry of the visit, across retries", () => {
    tr.enter("brumes", 1);
    t = 10 * 60_000;
    tr.enter("brumes", 1); // retry after R
    t = 12 * 60_000;
    tr.liberated("brumes");
    expect(sent.at(-1)).toEqual(["liberated", { territory: "brumes", minutes: "5-15" }]);
  });

  it("left reports the level and whether it was safe", () => {
    tr.left("rouille", 2, true);
    expect(sent).toEqual([["territory_left", { level: "rouille-2", safe: true }]]);
  });

  it("sends session_end once", () => {
    tr.sessionEnd("goudron");
    tr.sessionEnd("goudron");
    expect(sent).toEqual([["session_end", { minutes: "<1", furthest: "goudron" }]]);
  });
});
