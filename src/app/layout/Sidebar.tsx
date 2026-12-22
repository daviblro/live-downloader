import {
  CircleHelp,
  Download,
  Film,
  FolderOpen,
  HardDrive,
  LayoutDashboard,
  ListVideo,
  Settings2,
} from "lucide-react";
import type { DiskUsage } from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { diskLevel } from "../../shared/lib/disk";
import { formatBytes } from "../../shared/lib/format";

export type View = "overview" | "watch-list" | "recordings" | "settings" | "help";

const items: Array<{
  id: View;
  label: "overview" | "watchList" | "recordings" | "settings" | "help";
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "overview", icon: LayoutDashboard },
  { id: "watch-list", label: "watchList", icon: ListVideo },
  { id: "recordings", label: "recordings", icon: Film },
  { id: "settings", label: "settings", icon: Settings2 },
  { id: "help", label: "help", icon: CircleHelp },
];

interface SidebarProps {
  active: View;
  onNavigate: (view: View) => void;
  onOpenDownloads: () => void;
  downloadDirectory: string;
  diskUsage: DiskUsage | null;
}

export function Sidebar({
  active,
  onNavigate,
  onOpenDownloads,
  downloadDirectory,
  diskUsage,
}: SidebarProps) {
  const { locale, translation: t } = useI18n();
  const level = diskUsage && diskLevel(diskUsage);
  const freeText =
    diskUsage &&
    t.sidebar.freeOfTotal(
      formatBytes(diskUsage.availableBytes, locale),
      formatBytes(diskUsage.totalBytes, locale),
    );
  const usedPercent = diskUsage?.totalBytes
    ? Math.min(100, Math.max(0, (1 - diskUsage.availableBytes / diskUsage.totalBytes) * 100))
    : 0;
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark">
          <Download size={17} aria-hidden="true" />
        </span>
        <span>
          Live <strong>Downloader</strong>
        </span>
      </div>
      <nav aria-label={t.sidebar.primaryNavigation}>
        {items.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`nav-item ${active === id ? "active" : ""}`}
            aria-current={active === id ? "page" : undefined}
            onClick={() => onNavigate(id)}
          >
            <Icon size={19} aria-hidden="true" />
            {t.nav[label]}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className={`disk-summary ${level ?? ""}`}>
          <div className="disk-heading">
            <span className="disk-title">
              <HardDrive size={17} aria-hidden="true" />
              {t.sidebar.diskSpace}
            </span>
            {level && (
              <span className="disk-level">
                <i aria-hidden="true" />
                {t.sidebar.diskLevels[level]}
              </span>
            )}
          </div>
          <p>{freeText ?? t.sidebar.diskUnknown}</p>
          {freeText && (
            <div
              className="meter"
              role="meter"
              aria-label={t.sidebar.diskSpace}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(usedPercent)}
              aria-valuetext={freeText}
            >
              <span style={{ width: `${usedPercent}%` }} />
            </div>
          )}
        </div>
        <button
          type="button"
          className="path-button"
          onClick={onOpenDownloads}
          title={`${t.sidebar.openRecordingPath}: ${downloadDirectory}`}
        >
          <FolderOpen size={16} aria-hidden="true" />
          <span>
            <small>{t.sidebar.recordingPath}</small>
            {downloadDirectory}
          </span>
        </button>
      </div>
    </aside>
  );
}
