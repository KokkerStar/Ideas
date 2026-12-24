import { type ChangeEvent, type RefObject, useEffect, useId, useRef } from 'react';
import { DEFAULT_IDEA_FILTER, isDefaultFilter, type IdeaFilter } from '../domain';
import {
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
  pickButtonRef: RefObject<HTMLButtonElement | null>;
};

export function FilterBar({
  filter,
  onFilterChange,
  visibleCount,
  totalCount,
  onPick,
  pickedTitle,
  searchInputRef,
  pickButtonRef,
}: FilterBarProps) {
  const searchId = useId();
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

        <button
          ref={pickButtonRef}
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

        <p className="filter-bar__picked" role="status">
          {pickedTitle !== null ? pickedIdeaAnnouncement(pickedTitle) : null}
        </p>
      </div>
    </div>
  );
}
