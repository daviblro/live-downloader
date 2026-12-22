import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "../../../shared/components/EmptyState";
import type { WatchTarget } from "../../../shared/contracts";
import { useI18n } from "../../../shared/i18n";
import { displayState } from "../../../shared/lib/targetState";
import { WatchTable, type WatchTargetActions } from "./WatchTable";

interface WatchListPageProps {
  targets: WatchTarget[];
  monitoring: boolean;
  onAdd: () => void;
  actions: WatchTargetActions;
}

export function WatchListPage({ targets, monitoring, onAdd, actions }: WatchListPageProps) {
  const { translation: t } = useI18n();
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const matches = query
    ? targets.filter((target) =>
        [target.name, target.url, t.states[displayState(target, monitoring)]].some((value) =>
          value.toLowerCase().includes(query),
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
    <section className="list-view">
      <header className="topbar">
        <div>
          <h1>{t.list.title}</h1>
          <p>{t.list.description}</p>
        </div>
        {targets.length > 0 && addButton}
      </header>
      {targets.length > 0 && (
        <div className="list-toolbar">
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder={t.list.filterPlaceholder}
              aria-label={t.list.filterPlaceholder}
            />
          </label>
          <span role="status">
            {query
              ? t.list.matching(matches.length, targets.length)
              : t.list.sources(targets.length)}
          </span>
        </div>
      )}
      {!targets.length ? (
        <div className="list-empty">
          <EmptyState
            title={t.table.emptyTitle}
            description={t.table.emptyDescription}
            action={addButton}
          />
        </div>
      ) : !matches.length ? (
        <EmptyState
          title={t.list.noMatchesTitle(filter.trim())}
          description={t.list.noMatchesDescription}
          action={
            <button type="button" className="secondary-action" onClick={() => setFilter("")}>
              {t.list.clearFilter}
            </button>
          }
        />
      ) : (
        <WatchTable targets={matches} monitoring={monitoring} actions={actions} />
      )}
    </section>
  );
}
