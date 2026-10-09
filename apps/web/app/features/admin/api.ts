import type {
  AdminMenuItemDto,
  AdminUpdateUserInput,
  AdminUserDto,
  ApiData,
  CategoryDto,
  CategoryInput,
  DashboardDto,
  DashboardRange,
  MenuItemInput,
  OrderDetailDto,
  OrderStatus,
  OrderSummaryDto,
  Paginated,
} from '@ember-olive/shared';
import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest, apiSend } from '~/lib/api/client';
import { queryKeys } from '~/lib/api/query-keys';

/** A kitchen-board ticket, as served by GET /admin/orders/board. */
export interface BoardOrder {
  orderNumber: string;
  status: OrderStatus;
  customerName: string;
  placedAt: string;
  statusChangedAt: string;
  totalMinor: number;
  deliveryInstructions: string | null;
  items: Array<{ name: string; quantity: number; options: string[]; notes: string | null }>;
}

const qs = (params: Record<string, string | number | boolean | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && value !== false) search.set(key, String(value));
  }
  return search.toString();
};

export const dashboardQuery = (range: DashboardRange) =>
  queryOptions({
    queryKey: queryKeys.staff.dashboard(range),
    queryFn: async () =>
      (await apiRequest<ApiData<DashboardDto>>(`/admin/dashboard?range=${range}`)).data,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

export interface StaffOrderFilters {
  status?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
}

export const staffOrdersQuery = (filters: StaffOrderFilters) =>
  queryOptions({
    queryKey: queryKeys.staff.orders({ ...filters }),
    queryFn: () =>
      apiRequest<Paginated<OrderSummaryDto>>(`/admin/orders?${qs({ ...filters, pageSize: 15 })}`),
    placeholderData: keepPreviousData,
  });

export const boardQuery = queryOptions({
  queryKey: queryKeys.staff.board,
  queryFn: async () => (await apiRequest<ApiData<BoardOrder[]>>('/admin/orders/board')).data,
});

export const staffOrderDetailQuery = (orderNumber: string) =>
  queryOptions({
    queryKey: [...queryKeys.staff.all, 'order', orderNumber] as const,
    queryFn: async () =>
      (await apiRequest<ApiData<OrderDetailDto>>(`/admin/orders/${orderNumber}`)).data,
  });

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderNumber,
      status,
      note,
    }: {
      orderNumber: string;
      status: OrderStatus;
      note?: string;
    }) => apiSend<OrderDetailDto>('PATCH', `/admin/orders/${orderNumber}/status`, { status, note }),
    onSuccess: (order) => {
      queryClient.setQueryData(staffOrderDetailQuery(order.orderNumber).queryKey, order);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.staff.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
    },
  });
}

export interface AdminMenuFilters {
  search?: string;
  categoryId?: number;
  availability?: 'all' | 'available' | 'unavailable';
  includeArchived?: boolean;
  page?: number;
}

export const adminMenuItemsQuery = (filters: AdminMenuFilters) =>
  queryOptions({
    queryKey: queryKeys.admin.menuItems({ ...filters }),
    queryFn: () =>
      apiRequest<Paginated<AdminMenuItemDto>>(
        `/admin/menu-items?${qs({ ...filters, pageSize: 20 })}`,
      ),
    placeholderData: keepPreviousData,
  });

export const adminMenuItemQuery = (id: number) =>
  queryOptions({
    queryKey: queryKeys.admin.menuItem(id),
    queryFn: async () =>
      (await apiRequest<ApiData<AdminMenuItemDto>>(`/admin/menu-items/${id}`)).data,
  });

export const adminCategoriesQuery = queryOptions({
  queryKey: queryKeys.admin.categories,
  queryFn: async () => (await apiRequest<ApiData<CategoryDto[]>>('/admin/categories')).data,
});

/** Anything that changes the catalogue must refresh both the back office and the storefront. */
function useInvalidateCatalogue() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.menuAll });
    void queryClient.invalidateQueries({ queryKey: queryKeys.categories });
  };
}

export function useToggleAvailability() {
  const invalidate = useInvalidateCatalogue();
  return useMutation({
    mutationFn: ({ id, isAvailable }: { id: number; isAvailable: boolean }) =>
      apiSend<AdminMenuItemDto>('PATCH', `/admin/menu-items/${id}/availability`, { isAvailable }),
    onSettled: invalidate,
  });
}

export function useSaveMenuItem() {
  const invalidate = useInvalidateCatalogue();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: MenuItemInput }) =>
      id
        ? apiSend<AdminMenuItemDto>('PATCH', `/admin/menu-items/${id}`, input)
        : apiSend<AdminMenuItemDto>('POST', '/admin/menu-items', input),
    onSuccess: invalidate,
  });
}

export function useArchiveMenuItem() {
  const invalidate = useInvalidateCatalogue();
  return useMutation({
    mutationFn: async ({ id, restore }: { id: number; restore?: boolean }): Promise<void> => {
      if (restore) await apiSend<AdminMenuItemDto>('POST', `/admin/menu-items/${id}/restore`);
      else await apiSend<void>('DELETE', `/admin/menu-items/${id}`);
    },
    onSuccess: invalidate,
  });
}

export function useSaveCategory() {
  const invalidate = useInvalidateCatalogue();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: CategoryInput }) =>
      id
        ? apiSend<CategoryDto>('PATCH', `/admin/categories/${id}`, input)
        : apiSend<CategoryDto>('POST', '/admin/categories', input),
    onSuccess: invalidate,
  });
}

export function useDeleteCategory() {
  const invalidate = useInvalidateCatalogue();
  return useMutation({
    mutationFn: (id: number) => apiSend<void>('DELETE', `/admin/categories/${id}`),
    onSuccess: invalidate,
  });
}

export const adminUsersQuery = (filters: { search?: string; role?: string; page?: number }) =>
  queryOptions({
    queryKey: queryKeys.admin.users({ ...filters }),
    queryFn: () => apiRequest<Paginated<AdminUserDto>>(`/admin/users?${qs(filters)}`),
    placeholderData: keepPreviousData,
  });

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: number; changes: AdminUpdateUserInput }) =>
      apiSend<AdminUserDto>('PATCH', `/admin/users/${id}`, changes),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.all }),
  });
}
