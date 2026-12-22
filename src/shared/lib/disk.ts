import type { DiskUsage } from "../contracts";

/** Recording does not start below this. Matches `MIN_FREE_DISK_BYTES` in the engine. */
const blockedBelowBytes = 1024 ** 3;
const lowBelowBytes = 10 * 1024 ** 3;

export type DiskLevel = "good" | "low" | "blocked";

export function diskLevel({ availableBytes }: DiskUsage): DiskLevel {
  if (availableBytes < blockedBelowBytes) return "blocked";
  return availableBytes < lowBelowBytes ? "low" : "good";
}
