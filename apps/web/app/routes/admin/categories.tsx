import { zodResolver } from '@hookform/resolvers/zod';
import { categoryInputSchema, type CategoryDto } from '@ember-olive/shared';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ErrorState, PageSkeleton } from '~/components/feedback/states';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { controlA11y, Field } from '~/components/ui/field';
import { Input, Textarea } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { AdminPageHeader } from '~/features/admin/admin-ui';
import { adminCategoriesQuery, useDeleteCategory, useSaveCategory } from '~/features/admin/api';
import { requireSession } from '~/features/auth/session';
import { getErrorMessage } from '~/lib/api/errors';
import { applyServerErrors } from '~/lib/forms';
import type { Route } from './+types/categories';

export function meta() {
  return [{ title: 'Categories · Operations · EMBER & OLIVE' }];
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  await requireSession(request, ['ADMIN']);
  return null;
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
  return <PageSkeleton />;
}

const formSchema = z.object({
  name: categoryInputSchema.shape.name,
  slug: z.string().trim(),
  description: z.string().trim().max(500, 'Use at most 500 characters'),
  sortOrder: z.string().regex(/^\d{1,5}$/, 'Use a whole number'),
  isActive: z.boolean(),
});
type FormValues = z.infer<typeof formSchema>;

function CategoryDialog({
  category,
  open,
  onOpenChange,
}: {
  category: CategoryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const save = useSaveCategory();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    values: {
      name: category?.name ?? '',
      slug: category?.slug ?? '',
      description: category?.description ?? '',
      sortOrder: String(category?.sortOrder ?? 0),
      isActive: category?.isActive ?? true,
    },
  });
  const isActive = useWatch({ control: form.control, name: 'isActive' });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await save.mutateAsync({
        id: category?.id,
        input: {
          name: values.name,
          slug: values.slug || undefined,
          description: values.description || null,
          sortOrder: Number(values.sortOrder),
          isActive: values.isActive,
        },
      });
      toast.success(category ? 'Category updated' : 'Category created');
      onOpenChange(false);
    } catch (error) {
      if (!applyServerErrors(error, form.setError)) {
        form.setError('name', { message: getErrorMessage(error) }, { shouldFocus: true });
      }
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? `Edit ${category.name}` : 'New category'}</DialogTitle>
          <DialogDescription>
            Hidden categories (and their dishes) disappear from the public menu.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <Field id="category-name" label="Name" error={errors.name?.message}>
            <Input
              {...controlA11y('category-name', errors.name?.message)}
              {...form.register('name')}
            />
          </Field>
          <Field
            id="category-slug"
            label="URL slug"
            optional
            hint="Leave empty to build it from the name."
            error={errors.slug?.message}
          >
            <Input
              {...controlA11y('category-slug', errors.slug?.message, 'hint')}
              {...form.register('slug')}
            />
          </Field>
          <Field
            id="category-description"
            label="Description"
            optional
            error={errors.description?.message}
          >
            <Textarea
              {...controlA11y('category-description', errors.description?.message)}
              rows={2}
              {...form.register('description')}
            />
          </Field>
          <div className="grid grid-cols-2 items-end gap-5">
            <Field id="category-sort" label="Sort order" error={errors.sortOrder?.message}>
              <Input
                {...controlA11y('category-sort', errors.sortOrder?.message)}
                inputMode="numeric"
                {...form.register('sortOrder')}
              />
            </Field>
            <div className="flex h-12 items-center gap-3">
              <Switch
                id="category-active"
                checked={isActive}
                onCheckedChange={(checked) => form.setValue('isActive', checked)}
              />
              <Label htmlFor="category-active" className="font-medium">
                Visible on the menu
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Save category
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function CategoriesPage() {
  const { data, isPending, isError, error, refetch } = useQuery(adminCategoriesQuery);
  const [editing, setEditing] = useState<CategoryDto | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<CategoryDto | null>(null);
  const remove = useDeleteCategory();

  if (isPending) return <PageSkeleton />;
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />;

  return (
    <>
      <AdminPageHeader
        title="Categories"
        description="Sections of the menu, in display order."
        actions={
          <Button
            variant="ember"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus aria-hidden="true" /> New category
          </Button>
        }
      />
      <ul className="divide-y divide-sand-300 overflow-hidden rounded-2xl border border-sand-300 bg-paper">
        {data.map((category) => (
          <li key={category.id} className="flex flex-wrap items-center gap-4 p-4">
            <span className="w-10 text-sm text-charcoal-500 tabular-nums">
              #{category.sortOrder}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-semibold">
                {category.name}
                {category.isActive ? null : <Badge tone="dark">Hidden</Badge>}
              </p>
              <p className="truncate text-xs text-charcoal-600">
                /{category.slug} · {category.itemCount} dishes
                {category.description ? ` · ${category.description}` : ''}
              </p>
            </div>
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditing(category);
                  setDialogOpen(true);
                }}
              >
                <Pencil aria-hidden="true" /> Edit<span className="sr-only"> {category.name}</span>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive"
                onClick={() => setDeleting(category)}
              >
                <Trash2 aria-hidden="true" /> Delete
                <span className="sr-only"> {category.name}</span>
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <CategoryDialog category={editing} open={dialogOpen} onOpenChange={setDialogOpen} />
      <AlertDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Only empty categories can be deleted. If it still holds dishes, hide it instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!deleting) return;
                remove.mutate(deleting.id, {
                  onSuccess: () => toast.success(`${deleting.name} deleted`),
                  onError: (failure) =>
                    toast.error('Could not delete the category', {
                      description: getErrorMessage(failure),
                    }),
                });
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
