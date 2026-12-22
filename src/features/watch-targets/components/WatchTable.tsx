import { Pause, Pencil, Play, RefreshCw, Trash2 } from "lucide-react";
import { Avatar } from "../../../shared/components/Avatar";
import { RelativeTime } from "../../../shared/components/RelativeTime";
import { RowActions, type RowAction } from "../../../shared/components/RowActions";
import { StatusDot } from "../../../shared/components/StatusDot";
import type { WatchTarget } from "../../../shared/contracts";
import { useNow } from "../../../shared/hooks/useNow";
import { localizeRuntimeText, useI18n, type Translation } from "../../../shared/i18n";
import { displayState } from "../../../shared/lib/targetState";
import { ChannelLink } from "./ChannelLink";

export interface WatchTargetActions {
  onCheck: (target: WatchTarget) => void;
  onEdit: (target: WatchTarget) => void;
  onToggle: (target: WatchTarget) => void;
  onRemove: (target: WatchTarget) => void;
}

interface WatchTableProps {
  targets: WatchTarget[];
  monitoring: boolean;
  onOpenChannel: (target: WatchTarget) => void;
  /** Makes rows selectable, for lists shown beside a detail panel. */
  selection?: { selectedId: string | null; onSelect: (target: WatchTarget) => void };
  /** Adds the last recording and per-row actions, for managing the list. */
  actions?: WatchTargetActions;
}

/** States whose reason the user needs in order to act or to stop worrying. */
const explainedStates = new Set(["Needs attention", "Retrying", "Queued"]);

export function WatchTable({
  targets,
  monitoring,
  onOpenChannel,
  selection,
  actions,
}: WatchTableProps) {
  const { translation: t } = useI18n();
  const now = useNow(30_000);
  return (
    <div className="table-wrap">
      <table className={actions ? "manage-table" : "pick-table"}>
        <thead>
          <tr>
            <th scope="col">{t.common.source}</th>
            <th scope="col">{t.common.state}</th>
            <th scope="col">{t.table.nextCheck}</th>
            {actions && <th scope="col">{t.table.lastRecording}</th>}
            {actions && (
              <th scope="col" className="actions-head">
                {t.common.actions}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {targets.map((target) => {
            const selected = selection?.selectedId === target.id;
            const state = displayState(target, monitoring);
            const detail = localizeRuntimeText(target.statusDetail, t);
            const scheduled = state !== "Recording" && state !== "Disabled";
            return (
              <tr
                key={target.id}
                className={selected ? "selected" : undefined}
                onClick={selection && (() => selection.onSelect(target))}
              >
                <td>
                  <div className="source-cell">
                    <Avatar label={target.name} colorKey={target.id} imageUrl={target.avatarUrl} />
                    <div>
                      {selection ? (
                        // The click bubbles to the row, which selects the source.
                        <button type="button" className="row-select" aria-pressed={selected}>
                          {target.name}
                        </button>
                      ) : (
                        <strong>{target.name}</strong>
                      )}
                      <ChannelLink target={target} onOpen={onOpenChannel} />
                    </div>
                  </div>
                </td>
                <td>
                  <StatusDot state={state} />
                  {explainedStates.has(state) && (
                    <p className="status-detail" title={detail}>
                      {detail}
                    </p>
                  )}
                </td>
                <td className="muted-data">
                  <RelativeTime value={scheduled ? target.nextCheckAt : null} now={now} />
                </td>
                {actions && (
                  <td className="muted-data">
                    <RelativeTime value={target.lastRecordingAt} now={now} />
                  </td>
                )}
                {actions && (
                  <td className="actions-cell">
                    <RowActions items={targetActions(target, actions, t)} />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function targetActions(
  target: WatchTarget,
  { onCheck, onEdit, onToggle, onRemove }: WatchTargetActions,
  t: Translation,
): RowAction[] {
  return [
    { label: t.common.editSource(target.name), icon: Pencil, onRun: () => onEdit(target) },
    {
      label: t.common.checkNow(target.name),
      icon: RefreshCw,
      onRun: () => onCheck(target),
      disabled: !target.enabled || target.state === "Recording",
    },
    {
      label: target.enabled
        ? t.common.pauseSource(target.name)
        : t.common.resumeSource(target.name),
      icon: target.enabled ? Pause : Play,
      onRun: () => onToggle(target),
    },
    {
      label: t.common.removeSource(target.name),
      icon: Trash2,
      onRun: () => onRemove(target),
      danger: true,
    },
  ];
}
