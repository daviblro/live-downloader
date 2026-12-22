import { ExternalLink } from "lucide-react";
import type { WatchTarget } from "../../../shared/contracts";
import { useI18n } from "../../../shared/i18n";
import { streamHost } from "../../../shared/lib/streamUrl";

/** The channel's site name, which opens the channel in the browser. */
export function ChannelLink({
  target,
  onOpen,
}: {
  target: WatchTarget;
  onOpen: (target: WatchTarget) => void;
}) {
  const { translation: t } = useI18n();
  return (
    <button
      type="button"
      className="channel-link"
      aria-label={t.common.openChannel(target.name)}
      title={target.url}
      onClick={(event) => {
        // Inside a selectable row, opening the channel should not select it.
        event.stopPropagation();
        onOpen(target);
      }}
    >
      {streamHost(target.url)}
      <ExternalLink size={12} aria-hidden="true" />
    </button>
  );
}
