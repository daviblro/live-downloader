import type { RecordingJob } from "../../shared/contracts";

export function fileName(path: string | null): string {
  return path?.split(/[\\/]/).at(-1) ?? "";
}

/** Splits `Finals v1.5.mp4` into `Finals v1.5` and `.mp4`. */
export function splitFileName(name: string): { stem: string; extension: string } {
  const dot = name.lastIndexOf(".");
  return dot > 0
    ? { stem: name.slice(0, dot), extension: name.slice(dot) }
    : { stem: name, extension: "" };
}

export function totalFileSize(jobs: RecordingJob[]): number {
  return jobs.reduce((total, job) => total + (job.fileSizeBytes ?? 0), 0);
}
