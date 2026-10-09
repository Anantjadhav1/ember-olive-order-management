import type { MenuItemSummaryDto } from '@ember-olive/shared';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '~/components/feedback/states';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog';
import { Skeleton } from '~/components/ui/skeleton';
import { menuItemQuery } from '~/features/menu/queries';
import { money } from '~/lib/format';
import { dishImage } from '~/lib/media';
import { ItemCustomizer } from './item-customizer';
import { useAddToCart } from './use-add-to-cart';

function CustomizeDialogBody({ slug, onDone }: { slug: string; onDone: () => void }) {
  const { data: item, isPending, isError, error, refetch } = useQuery(menuItemQuery(slug));
  if (isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="aspect-[16/9]" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-24" />
      </div>
    );
  }
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />;
  const image = dishImage(item.imageUrl, '32rem');
  return (
    <>
      {image ? (
        <img
          src={image.src}
          srcSet={image.srcSet}
          sizes={image.sizes}
          alt={item.imageAlt ?? item.name}
          className="-mx-6 -mt-6 aspect-[16/9] w-[calc(100%+3rem)] max-w-none object-cover sm:-mx-8 sm:-mt-8 sm:w-[calc(100%+4rem)]"
        />
      ) : null}
      <div className="space-y-2">
        <DialogTitle>{item.name}</DialogTitle>
        <DialogDescription>
          {item.shortDescription}{' '}
          <span className="font-semibold text-charcoal-900">From {money(item.priceMinor)}.</span>
        </DialogDescription>
      </div>
      <ItemCustomizer item={item} onAdded={onDone} />
    </>
  );
}

/** Adds simple dishes instantly; dishes with options open a customisation dialog first. */
export function AddToCartButton({
  item,
  size = 'sm',
}: {
  item: MenuItemSummaryDto;
  size?: 'sm' | 'md';
}) {
  const [open, setOpen] = useState(false);
  const addToCart = useAddToCart();

  if (!item.isAvailable) {
    return (
      <Button size={size} variant="subtle" disabled>
        Sold out
      </Button>
    );
  }

  if (item.hasOptions) {
    return (
      <>
        <Button
          size={size}
          onClick={() => setOpen(true)}
          aria-label={`Choose options and add ${item.name}`}
        >
          <Plus aria-hidden="true" /> Add
        </Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-xl">
            {open ? <CustomizeDialogBody slug={item.slug} onDone={() => setOpen(false)} /> : null}
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <Button
      size={size}
      onClick={() =>
        addToCart({
          menuItemId: item.id,
          slug: item.slug,
          name: item.name,
          imageUrl: item.imageUrl,
          basePriceMinor: item.priceMinor,
          unitPriceMinor: item.priceMinor,
          quantity: 1,
          options: [],
        })
      }
      aria-label={`Add ${item.name} to cart`}
    >
      <Plus aria-hidden="true" /> Add
    </Button>
  );
}
