import type { ApiData, OrderDetailDto, OrderSummaryDto, Paginated } from '@ember-olive/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiRequest } from '~/lib/api/client';
import { queryKeys } from '~/lib/api/query-keys';

export function orderDetailQuery(orderNumber: string) {
  return queryOptions({
    queryKey: queryKeys.orders.detail(orderNumber),
    queryFn: async () =>
      (await apiRequest<ApiData<OrderDetailDto>>(`/orders/${encodeURIComponent(orderNumber)}`))
        .data,
    staleTime: 10_000,
  });
}

export function myOrdersQuery(page: number) {
  return queryOptions({
    queryKey: queryKeys.orders.mine(page),
    queryFn: () => apiRequest<Paginated<OrderSummaryDto>>(`/orders?page=${page}&pageSize=8`),
  });
}
