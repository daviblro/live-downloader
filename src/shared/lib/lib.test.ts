import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBatcher } from "./batch";
import { formatRelative } from "./dates";
import { diskLevel } from "./disk";
import { formatBytes, formatDuration } from "./format";
import { normalizeStreamUrl, suggestStreamName } from "./streamUrl";

describe("createBatcher", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("covers a burst of events with one run", async () => {
    const work = vi.fn().mockResolvedValue(undefined);
    const batcher = createBatcher(work, 250);
    for (let event = 0; event < 41; event += 1) batcher.schedule();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(work).toHaveBeenCalledOnce();
  });

  it("runs once more for events that arrive while it is working", async () => {
    let finish = () => {};
    const work = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const batcher = createBatcher(work, 250);
    batcher.schedule();
    await vi.advanceTimersByTimeAsync(250);
    batcher.schedule();
    batcher.schedule();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(work).toHaveBeenCalledOnce();
    finish();
    await vi.advanceTimersByTimeAsync(250);
    expect(work).toHaveBeenCalledTimes(2);
  });

  it("stops after being cancelled", async () => {
    const work = vi.fn().mockResolvedValue(undefined);
    const batcher = createBatcher(work, 250);
    batcher.schedule();
    batcher.cancel();
    batcher.schedule();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(work).not.toHaveBeenCalled();
  });
});

describe("diskLevel", () => {
  it("warns before recording is blocked", () => {
    const level = (availableBytes: number) => diskLevel({ totalBytes: 1e12, availableBytes });
    expect(level(500e9)).toBe("good");
    expect(level(5e9)).toBe("low");
    expect(level(5e8)).toBe("blocked");
  });
});

describe("stream URLs", () => {
  it("adds a missing scheme and rejects anything that is not a web address", () => {
    expect(normalizeStreamUrl(" twitch.tv/example ")).toBe("https://twitch.tv/example");
    expect(normalizeStreamUrl("http://localhost:8080/live")).toBe("http://localhost:8080/live");
    for (const value of ["", "example", "not a url", "ftp://example.com/a", "https://"])
      expect(normalizeStreamUrl(value)).toBeNull();
  });

  // The same cases as the Rust test for imported streams.
  it.each([
    ["https://www.twitch.tv/northernlight", "northernlight"],
    ["https://www.youtube.com/@retrorumble/live", "retrorumble"],
    ["https://www.youtube.com/channel/UC123/live", "UC123"],
    ["https://www.youtube.com/watch?v=abc", ""],
    ["https://example.com/live", ""],
  ])("suggests a name for %s", (url, name) => {
    expect(suggestStreamName(url)).toBe(name);
  });
});

describe("formatting", () => {
  it("formats sizes and durations", () => {
    expect(formatBytes(1_500_000_000, "en")).toBe("1.5 GB");
    expect(formatBytes(1_500_000_000, "pt-BR")).toBe("1,5 GB");
    expect(formatDuration(65_000)).toBe("1:05");
    expect(formatDuration(3_725_000)).toBe("1:02:05");
  });

  it("describes nearby times relative to now", () => {
    const now = Date.parse("2026-01-10T12:00:00Z");
    expect(formatRelative("2026-01-10T12:03:00Z", "en", now)).toBe("in 3 min.");
    expect(formatRelative("2026-01-10T12:00:10Z", "en", now)).toBe("now");
    expect(formatRelative("2025-12-01T12:00:00Z", "en", now)).toContain("2025");
  });
});
