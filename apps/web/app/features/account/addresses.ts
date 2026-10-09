import type { AddressDto, AddressInput } from '@ember-olive/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '~/lib/api/client';
import { queryKeys } from '~/lib/api/query-keys';

export interface AddressDraft {
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
}

export function emptyAddress(overrides: Partial<AddressDraft> = {}): AddressDraft {
  return {
    label: 'Home',
    recipientName: '',
    phone: '',
    line1: '',
    line2: '',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '',
    ...overrides,
  };
}

export function draftFromAddress(address: AddressDto): AddressDraft {
  return { ...address, line2: address.line2 ?? '' };
}

export const addressesQuery = queryOptions({
  queryKey: queryKeys.addresses,
  queryFn: () => apiGet<AddressDto[]>('/users/me/addresses'),
});

export function useSaveAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: AddressInput }) =>
      id
        ? apiSend<AddressDto>('PATCH', `/users/me/addresses/${id}`, input)
        : apiSend<AddressDto>('POST', '/users/me/addresses', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.addresses }),
  });
}

export function useDeleteAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiSend<void>('DELETE', `/users/me/addresses/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.addresses }),
  });
}
