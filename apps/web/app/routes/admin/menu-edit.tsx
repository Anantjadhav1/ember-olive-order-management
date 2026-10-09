import { useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { ErrorState, PageSkeleton } from '~/components/feedback/states';
import { AdminPageHeader } from '~/features/admin/admin-ui';
import { adminCategoriesQuery, adminMenuItemQuery } from '~/features/admin/api';
import { MenuItemForm } from '~/features/admin/menu-item-form';
import { requireSession } from '~/features/auth/session';
import type { Route } from './+types/menu-edit';

export function meta() {
  return [{ title: 'Edit dish · Operations · EMBER & OLIVE' }];
}

/** Creating and editing dishes is for administrators only (staff are sent to the dashboard). */
export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  await requireSession(request, ['ADMIN']);
  return null;
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
  return <PageSkeleton />;
}

export default function MenuEditPage() {
  const { id } = useParams();
  const itemId = id ? Number(id) : null;
  const categories = useQuery(adminCategoriesQuery);
  const item = useQuery({ ...adminMenuItemQuery(itemId ?? 0), enabled: Boolean(itemId) });

  const back = (
    <Link
      to="/admin/menu"
      className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-charcoal-600 hover:text-charcoal-950"
    >
      <ChevronLeft className="size-4" aria-hidden="true" /> Back to the menu
    </Link>
  );

  if (categories.isPending || (itemId && item.isPending)) return <PageSkeleton />;
  if (categories.isError)
    return <ErrorState error={categories.error} onRetry={() => void categories.refetch()} />;
  if (itemId && item.isError)
    return <ErrorState error={item.error} onRetry={() => void item.refetch()} />;

  return (
    <>
      {back}
      <AdminPageHeader
        title={itemId ? `Edit ${item.data?.name ?? 'dish'}` : 'New dish'}
        description="Changes go live on the menu as soon as you save. Past orders keep the prices they were placed at."
      />
      <MenuItemForm
        key={item.data?.updatedAt ?? 'new'}
        item={itemId ? (item.data ?? null) : null}
        categories={categories.data}
      />
    </>
  );
}
