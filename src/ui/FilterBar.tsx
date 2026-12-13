import { type ChangeEvent, type RefObject, useEffect, useId, useRef } from 'react';
import {
  DEFAULT_IDEA_FILTER,
  STATUS_FILTERS,
  isDefaultFilter,
  type IdeaFilter,
  type StatusFilter,
} from '../domain';
import {
  STATUS_FILTER_LABELS,
  UI_MESSAGES,
  activeTagFilterText,
  pickedIdeaAnnouncement,
  removeTagFilterLabel,
  visibleIdeasCount,
} from './messages';

type FilterBarProps = {
  filter: IdeaFilter;
  onFilterChange: (filter: IdeaFilter) => void;
  visibleCount: number;
  totalCount: number;
  onPick: () => void;
  pickedTitle: string | null;
  searchInputRef: RefObject<HTMLInputElement | null>;
};

export function FilterBar({
  filter,
  onFilterChange,
  visibleCount,
  totalCount,
  onPick,
  pickedTitle,
  searchInputRef,
}: FilterBarProps) {
  const searchId = useId();
  const statusId = useId();
  const removeTagButtonRef = useRef<HTMLButtonElement>(null);
  const prevTagRef = useRef<string | null>(filter.tag);

  useEffect(() => {
    if (filter.tag !== null && filter.tag !== prevTagRef.current) {
      removeTagButtonRef.current?.focus();
    }
    prevTagRef.current = filter.tag;
  }, [filter.tag]);

  const showClearButton = !isDefaultFilter(filter);

  function handleQueryChange(event: ChangeEvent<HTMLInputElement>) {
    onFilterChange({ ...filter, query: event.target.value });
  }

  function handleStatusChange(event: ChangeEvent<HTMLSelectElement>) {
    onFilterChange({ ...filter, status: event.target.value as StatusFilter });
  }

  function handleRemoveTag() {
    onFilterChange({ ...filter, tag: null });
    searchInputRef.current?.focus();
  }

  function handleResetFilters() {
    onFilterChange(DEFAULT_IDEA_FILTER);
    searchInputRef.current?.focus();
  }

  return (
    <div className="filter-bar" role="search" aria-label={UI_MESSAGES.filterRegionLabel}>
      <div className="filter-bar__controls">
        <div className="filter-bar__field filter-bar__search">
          <label className="field-label" htmlFor={searchId}>
            {UI_MESSAGES.searchLabel}
          </label>
          <input
            ref={searchInputRef}
            id={searchId}
            name="query"
            type="search"
            autoComplete="off"
            className="field-control filter-bar__search-input"
            value={filter.query}
            onChange={handleQueryChange}
          />
        </div>

        <div className="filter-bar__field filter-bar__status">
          <label className="field-label" htmlFor={statusId}>
            {UI_MESSAGES.statusFilterLabel}
          </label>
          <select
            id={statusId}
            name="statusFilter"
            className="field-control filter-bar__select"
            value={filter.status}
            onChange={handleStatusChange}
          >
            {STATUS_FILTERS.map((status) => (
              <option key={status} value={status}>
                {STATUS_FILTER_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="filter-bar__pick"
          disabled={visibleCount === 0}
          onClick={onPick}
        >
          {UI_MESSAGES.pickRandomButton}
        </button>
      </div>

      <div className="filter-bar__meta">
        <p className="filter-bar__count" role="status">
          {visibleIdeasCount(visibleCount, totalCount)}
        </p>

        {filter.tag !== null ? (
          <span className="filter-bar__tag-chip">
            <span className="filter-bar__tag-text">{activeTagFilterText(filter.tag)}</span>
            <button
              ref={removeTagButtonRef}
              type="button"
              className="filter-bar__tag-remove"
              aria-label={removeTagFilterLabel(filter.tag)}
              onClick={handleRemoveTag}
            >
              <span aria-hidden="true">×</span>
            </button>
          </span>
        ) : null}

        {showClearButton ? (
          <button type="button" className="filter-bar__reset" onClick={handleResetFilters}>
            {UI_MESSAGES.clearFiltersButton}
          </button>
        ) : null}

        {pickedTitle !== null ? (
          <p className="filter-bar__picked" role="status">
            {pickedIdeaAnnouncement(pickedTitle)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
