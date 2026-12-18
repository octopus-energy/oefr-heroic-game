import { describe, expect, it, vi } from "vitest";
import { createSink } from "./sink";

describe("createSink", () => {
  it("send mode forwards name and props", () => {
    const send = vi.fn();
    createSink("send", send)("defeat", { level: "cendres-2", cause: "seed" });
    expect(send).toHaveBeenCalledWith("defeat", { level: "cendres-2", cause: "seed" });
  });

  it("log mode never sends", () => {
    const send = vi.fn();
    const log = vi.spyOn(console, "debug").mockImplementation(() => {});
    createSink("log", send)("wave_start", { level: "goudron-1", attempt: "1" });
    expect(send).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("off mode does nothing", () => {
    const send = vi.fn();
    createSink("off", send)("liberated", { territory: "brumes", minutes: "5-15" });
    expect(send).not.toHaveBeenCalled();
  });
});
