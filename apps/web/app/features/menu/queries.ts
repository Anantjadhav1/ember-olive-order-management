import type {
  ApiData,
  CategoryDto,
  MenuItemDetailDto,
  MenuItemSummaryDto,
  Paginated,
  PublicConfigDto,
} from '@ember-olive/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { browserFetcher, type JsonFetcher } from '~/lib/api/fetcher';
import { queryKeys } from '~/lib/api/query-keys';

/** Normalised menu filters as they appear in the URL. */
export interface MenuFilters {
  search?: string;
  category?: string;
  diet?: string[];
  sort?: string;
  availableOnly?: boolean;
  chefSpecial?: boolean;
  page?: number;
}

export function filtersToSearchParams(filters: MenuFilters) {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.category) params.set('category', filters.category);
  if (filters.diet && filters.diet.length) params.set('diet', [...filters.diet].sort().join(','));
  if (filters.sort && filters.sort !== 'popular') params.set('sort', filters.sort);
  if (filters.availableOnly) params.set('availableOnly', 'true');
  if (filters.chefSpecial) params.set('chefSpecial', 'true');
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  return params;
}

export function filtersFromSearchParams(params: URLSearchParams): MenuFilters {
  const diet = params.get('diet');
  const page = Number(params.get('page') ?? '1');
  return {
    search: params.get('search')?.slice(0, 80) || undefined,
    category: params.get('category') || undefined,
    diet: diet ? diet.split(',').filter(Boolean) : [],
    sort: params.get('sort') || 'popular',
    availableOnly: params.get('availableOnly') === 'true',
    chefSpecial: params.get('chefSpecial') === 'true',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export const MENU_PAGE_SIZE = 12;

export function menuListQuery(filters: MenuFilters, fetcher: JsonFetcher = browserFetcher) {
  const params = filtersToSearchParams(filters);
  params.set('pageSize', String(MENU_PAGE_SIZE));
  const key = Object.fromEntries(params);
  return queryOptions({
    queryKey: queryKeys.menu(key),
    queryFn: () => fetcher<Paginated<MenuItemSummaryDto>>(`/menu?${params}`),
    placeholderData: keepPreviousData,
  });
}

export function featuredQuery(fetcher: JsonFetcher = browserFetcher) {
  return queryOptions({
    queryKey: queryKeys.featured,
    queryFn: async () =>
      (await fetcher<Paginated<MenuItemSummaryDto>>('/menu?featured=true&pageSize=6&sort=popular'))
        .data,
    staleTime: 60_000,
  });
}

export function chefSpecialsQuery(fetcher: JsonFetcher = browserFetcher) {
  return queryOptions({
    queryKey: queryKeys.chefSpecials,
    queryFn: async () =>
      (await fetcher<Paginated<MenuItemSummaryDto>>('/menu?chefSpecial=true&pageSize=10')).data,
    staleTime: 60_000,
  });
}

export function menuItemQuery(slug: string, fetcher: JsonFetcher = browserFetcher) {
  return queryOptions({
    queryKey: queryKeys.menuItem(slug),
    queryFn: async () =>
      (await fetcher<ApiData<MenuItemDetailDto>>(`/menu/${encodeURIComponent(slug)}`)).data,
  });
}

export function categoriesQuery(fetcher: JsonFetcher = browserFetcher) {
  return queryOptions({
    queryKey: queryKeys.categories,
    queryFn: async () => (await fetcher<ApiData<CategoryDto[]>>('/categories')).data,
    staleTime: 5 * 60_000,
  });
}

export function publicConfigQuery(fetcher: JsonFetcher = browserFetcher) {
  return queryOptions({
    queryKey: queryKeys.config,
    queryFn: async () => (await fetcher<ApiData<PublicConfigDto>>('/config')).data,
    staleTime: 10 * 60_000,
  });
}
