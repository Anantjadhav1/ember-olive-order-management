import type { AdminMenuItemDto } from '@ember-olive/shared';
import { useQuery } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Pencil, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { EmptyState, ErrorState } from '~/components/feedback/states';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Switch } from '~/components/ui/controls';
import { Input, NativeSelect } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Pagination } from '~/components/ui/pagination';
import { Skeleton } from '~/components/ui/skeleton';
import { AdminPageHeader } from '~/features/admin/admin-ui';
import {
  adminCategoriesQuery,
  adminMenuItemsQuery,
  useArchiveMenuItem,
  useToggleAvailability,
} from '~/features/admin/api';
import { useSession } from '~/features/auth/session';
import { useDebouncedValue } from '~/hooks/use-debounced-value';
import { getErrorMessage } from '~/lib/api/errors';
import { money } from '~/lib/format';
import { dishImage } from '~/lib/media';
import { cn } from '~/lib/utils';

export function meta() {
  return [{ title: 'Menu · Operations · EMBER & OLIVE' }];
}

function AvailabilitySwitch({ item }: { item: AdminMenuItemDto }) {
  const toggle = useToggleAvailability();
  const checked = toggle.isPending ? Boolean(toggle.variables?.isAvailable) : item.isAvailable;
  return (
    <Switch
      checked={checked}
      disabled={Boolean(item.archivedAt) || toggle.isPending}
      aria-label={`${item.name} is ${item.isAvailable ? 'available' : 'sold out'}`}
      onCheckedChange={(isAvailable) =>
        toggle.mutate(
          { id: item.id, isAvailable },
          {
            onSuccess: () =>
              toast.success(
                `${item.name} is ${isAvailable ? 'back on the menu' : 'marked sold out'}`,
              ),
            onError: (error) => toast.error(getErrorMessage(error)),
          },
        )
      }
    />
  );
}

export default function AdminMenuPage() {
  const { isAdmin } = useSession();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const debounced = useDebouncedValue(search.trim(), 300);
  const [archiving, setArchiving] = useState<AdminMenuItemDto | null>(null);
  const archive = useArchiveMenuItem();
  const categoryId = Number(params.get('categoryId')) || undefined;
  const availability =
    (params.get('availability') as 'all' | 'available' | 'unavailable' | null) ?? 'all';
  const includeArchived = params.get('archived') === '1';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);

  const categories = useQuery(adminCategoriesQuery);
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQuery(
    adminMenuItemsQuery({
      search: debounced || undefined,
      categoryId,
      availability,
      includeArchived,
      page,
    }),
  );

  const setParam = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setParams(next, { replace: true, preventScrollReset: true });
  };

  return (
    <>
      <AdminPageHeader
        title="Menu"
        description={
          isAdmin
            ? 'Edit dishes, prices and options, and mark dishes as sold out.'
            : 'Mark dishes as sold out when the kitchen runs out. Administrators edit dishes and prices.'
        }
        actions={
          isAdmin ? (
            <Button asChild variant="ember">
              <Link to="/admin/menu/new">
                <Plus aria-hidden="true" /> New dish
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="mb-6 flex flex-wrap items-end gap-3 rounded-2xl border border-sand-300 bg-paper p-4">
        <div className="relative w-full sm:w-64">
          <Label htmlFor="menu-admin-search" className="sr-only">
            Search dishes
          </Label>
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-charcoal-500"
            aria-hidden="true"
          />
          <Input
            id="menu-admin-search"
            value={search}
            onChange={(event) => setSearch(event.target.value.slice(0, 80))}
            placeholder="Search dishes"
            className="h-10 pl-11"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="menu-admin-category" className="text-xs">
            Category
          </Label>
          <NativeSelect
            id="menu-admin-category"
            value={categoryId ?? ''}
            onChange={(event) => setParam('categoryId', event.target.value || undefined)}
            className="h-10 w-48 text-sm"
          >
            <option value="">All categories</option>
            {categories.data?.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1">
          <Label htmlFor="menu-admin-availability" className="text-xs">
            Availability
          </Label>
          <NativeSelect
            id="menu-admin-availability"
            value={availability}
            onChange={(event) =>
              setParam(
                'availability',
                event.target.value === 'all' ? undefined : event.target.value,
              )
            }
            className="h-10 w-40 text-sm"
          >
            <option value="all">All</option>
            <option value="available">Available</option>
            <option value="unavailable">Sold out</option>
          </NativeSelect>
        </div>
        {isAdmin ? (
          <div className="flex h-10 items-center gap-2">
            <Switch
              id="menu-admin-archived"
              checked={includeArchived}
              onCheckedChange={(checked) => setParam('archived', checked ? '1' : undefined)}
            />
            <Label htmlFor="menu-admin-archived" className="font-medium">
              Show archived
            </Label>
          </div>
        ) : null}
      </div>

      {isPending ? (
        <Skeleton className="h-96" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : data.data.length === 0 ? (
        <EmptyState title="No dishes match" description="Try a different search or filter." />
      ) : (
        <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')}>
          <ul className="divide-y divide-sand-300 overflow-hidden rounded-2xl border border-sand-300 bg-paper">
            {data.data.map((item) => {
              const image = dishImage(item.imageUrl, '4rem');
              return (
                <li
                  key={item.id}
                  className={cn(
                    'flex flex-wrap items-center gap-4 p-4',
                    item.archivedAt && 'opacity-60',
                  )}
                >
                  <div className="size-14 shrink-0 overflow-hidden rounded-lg bg-sand">
                    {image ? (
                      <img
                        src={image.src}
                        srcSet={image.srcSet}
                        sizes="4rem"
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-xs text-charcoal-600">
                      {item.category.name} · /menu/{item.slug}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {item.isFeatured ? <Badge tone="ember">Featured</Badge> : null}
                      {item.isChefSpecial ? <Badge tone="olive">Chef recommends</Badge> : null}
                      {item.archivedAt ? <Badge tone="dark">Archived</Badge> : null}
                      {item.optionGroups.length ? (
                        <Badge>{item.optionGroups.length} option groups</Badge>
                      ) : null}
                    </div>
                  </div>
                  <p className="w-24 font-semibold tabular-nums">{money(item.priceMinor)}</p>
                  <div className="flex items-center gap-2">
                    <AvailabilitySwitch item={item} />
                    <span className="w-16 text-xs text-charcoal-600">
                      {item.isAvailable ? 'Available' : 'Sold out'}
                    </span>
                  </div>
                  {isAdmin ? (
                    <div className="flex gap-1">
                      <Button asChild size="sm" variant="ghost">
                        <Link to={`/admin/menu/${item.id}`}>
                          <Pencil aria-hidden="true" /> Edit
                          <span className="sr-only"> {item.name}</span>
                        </Link>
                      </Button>
                      {item.archivedAt ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            archive.mutate(
                              { id: item.id, restore: true },
                              { onSuccess: () => toast.success(`${item.name} restored`) },
                            )
                          }
                        >
                          <ArchiveRestore aria-hidden="true" /> Restore
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => setArchiving(item)}
                        >
                          <Archive aria-hidden="true" /> Archive
                          <span className="sr-only"> {item.name}</span>
                        </Button>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <Pagination
            className="mt-8"
            page={data.meta.page}
            totalPages={data.meta.totalPages}
            hrefFor={(target) => {
              const next = new URLSearchParams(params);
              next.set('page', String(target));
              return `?${next}`;
            }}
            label="Dish pages"
          />
        </div>
      )}

      <AlertDialog open={Boolean(archiving)} onOpenChange={(open) => !open && setArchiving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive {archiving?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              It disappears from the menu straight away. Past orders keep their records, and you can
              restore it later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!archiving) return;
                archive.mutate(
                  { id: archiving.id },
                  {
                    onSuccess: () => toast.success(`${archiving.name} archived`),
                    onError: (failure) => toast.error(getErrorMessage(failure)),
                  },
                );
              }}
            >
              Archive dish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
