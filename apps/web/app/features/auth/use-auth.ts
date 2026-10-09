import type { ApiData, LoginInput, RegisterInput, SessionDto } from '@ember-olive/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest, setCsrfToken } from '~/lib/api/client';
import { queryKeys } from '~/lib/api/query-keys';

function useEstablishSession() {
  const queryClient = useQueryClient();
  return (session: SessionDto) => {
    setCsrfToken(session.csrfToken);
    // Another account may have been signed in on this tab: drop its private data.
    queryClient.removeQueries({ queryKey: queryKeys.orders.all });
    queryClient.removeQueries({ queryKey: queryKeys.addresses });
    queryClient.removeQueries({ queryKey: queryKeys.notifications });
    queryClient.removeQueries({ queryKey: queryKeys.staff.all });
    queryClient.removeQueries({ queryKey: queryKeys.admin.all });
    queryClient.setQueryData(queryKeys.session, session);
  };
}

export function useLogin() {
  const establish = useEstablishSession();
  return useMutation({
    mutationFn: async (input: LoginInput) =>
      (await apiRequest<ApiData<SessionDto>>('/auth/login', { method: 'POST', json: input })).data,
    onSuccess: establish,
  });
}

export function useRegister() {
  const establish = useEstablishSession();
  return useMutation({
    mutationFn: async (input: RegisterInput) =>
      (await apiRequest<ApiData<SessionDto>>('/auth/register', { method: 'POST', json: input }))
        .data,
    onSuccess: establish,
  });
}
