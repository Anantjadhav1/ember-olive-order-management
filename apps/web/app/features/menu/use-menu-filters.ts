import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { filtersFromSearchParams, filtersToSearchParams, type MenuFilters } from './queries';

/**
 * Menu filters live in the URL (shareable, back-button friendly and server-rendered).
 * Changing any filter other than the page sends the guest back to page 1.
 */
export function useMenuFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => filtersFromSearchParams(searchParams), [searchParams]);

  const update = useCallback(
    (changes: Partial<MenuFilters>) => {
      const next = { ...filtersFromSearchParams(searchParams), ...changes };
      if (!('page' in changes)) next.page = 1;
      setSearchParams(filtersToSearchParams(next), { replace: true, preventScrollReset: true });
    },
    [searchParams, setSearchParams],
  );

  const hrefForPage = useCallback(
    (page: number) => `?${filtersToSearchParams({ ...filters, page }).toString()}`,
    [filters],
  );

  const activeFilterCount =
    (filters.diet?.length ?? 0) + (filters.availableOnly ? 1 : 0) + (filters.chefSpecial ? 1 : 0);

  return { filters, update, hrefForPage, activeFilterCount };
}
