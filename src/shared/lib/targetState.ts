import type { TargetState, WatchTarget } from "../contracts";

/** The state to show: a source is paused on its own or because monitoring is paused. */
export function displayState(target: WatchTarget, monitoring: boolean): TargetState {
  if (target.state === "Recording") return "Recording";
  return target.enabled && monitoring ? target.state : "Disabled";
}
