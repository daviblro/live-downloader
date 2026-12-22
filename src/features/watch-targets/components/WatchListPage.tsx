import { Plus } from "lucide-react";
import { EmptyState } from "../../../shared/components/EmptyState";
import { SearchField } from "../../../shared/components/SearchField";
import type { WatchTarget } from "../../../shared/contracts";
import { useListFilter } from "../../../shared/hooks/useListFilter";
import { useI18n } from "../../../shared/i18n";
import { displayState } from "../../../shared/lib/targetState";
import { WatchTable, type WatchTargetActions } from "./WatchTable";

interface WatchListPageProps {
  targets: WatchTarget[];
  monitoring: boolean;
  onAdd: () => void;
  onOpenChannel: (target: WatchTarget) => void;
  actions: WatchTargetActions;
}

export function WatchListPage({
  targets,
  monitoring,
  onAdd,
  onOpenChannel,
  actions,
}: WatchListPageProps) {
  const { translation: t } = useI18n();
  const filter = useListFilter();
  const matches = filter.query
    ? targets.filter((target) =>
        [target.name, target.url, t.states[displayState(target, monitoring)]].some((value) =>
          value.toLowerCase().includes(filter.query),
        ),
      )
    : targets;
  const addButton = (
    <button type="button" className="primary-action" onClick={onAdd}>
      <Plus size={18} aria-hidden="true" />
      {t.common.addStream}
    </button>
  );
  return (
    <section className="page">
      <header className="topbar">
        <div>
          <h1>{t.list.title}</h1>
          <p>{t.list.description}</p>
        </div>
        {targets.length > 0 && addButton}
      </header>
      {targets.length > 0 && (
        <div className="list-toolbar">
          <SearchField
            label={t.list.filterPlaceholder}
            value={filter.text}
            onChange={filter.change}
          />
          <span role="status">
            {filter.query
              ? t.list.matching(matches.length, targets.length)
              : t.list.sources(targets.length)}
          </span>
        </div>
      )}
      <div {...filter.listProps} className={targets.length ? undefined : "list-empty"}>
        {!targets.length ? (
          <EmptyState
            title={t.table.emptyTitle}
            description={t.table.emptyDescription}
            action={addButton}
          />
        ) : !matches.length ? (
          <EmptyState
            title={t.list.noMatchesTitle(filter.text.trim())}
            description={t.list.noMatchesDescription}
            action={
              <button type="button" className="secondary-action" onClick={filter.clear}>
                {t.list.clearFilter}
              </button>
            }
          />
        ) : (
          <WatchTable
            onOpenChannel={onOpenChannel}
            targets={matches}
            monitoring={monitoring}
            actions={actions}
          />
        )}
      </div>
    </section>
  );
}
