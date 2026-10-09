import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { apiRequest, setCsrfToken } from '~/lib/api/client';
import { getErrorMessage } from '~/lib/api/errors';
import { queryKeys } from '~/lib/api/query-keys';

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
    onSuccess: async () => {
      setCsrfToken(null);
      queryClient.setQueryData(queryKeys.session, { user: null, csrfToken: null });
      // Drop every cached private resource so the next user never sees it.
      queryClient.removeQueries({ queryKey: queryKeys.orders.all });
      queryClient.removeQueries({ queryKey: queryKeys.staff.all });
      queryClient.removeQueries({ queryKey: queryKeys.admin.all });
      queryClient.removeQueries({ queryKey: queryKeys.addresses });
      queryClient.removeQueries({ queryKey: queryKeys.notifications });
      toast.success('Signed out. See you soon.');
      await navigate('/');
    },
    onError: (error) => toast.error(getErrorMessage(error, 'Could not sign out.')),
  });
}
