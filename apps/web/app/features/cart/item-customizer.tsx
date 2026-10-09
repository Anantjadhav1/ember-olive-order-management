import type { MenuItemDetailDto, MenuOptionGroupDto } from '@ember-olive/shared';
import { MAX_LINE_QUANTITY } from '@ember-olive/shared';
import { ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useId, useMemo, useRef, useState } from 'react';
import { Button } from '~/components/ui/button';
import { Checkbox, RadioGroup, RadioGroupItem } from '~/components/ui/controls';
import { Textarea } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { QuantityStepper } from '~/components/ui/quantity-stepper';
import { money } from '~/lib/format';
import { cn } from '~/lib/utils';
import {
  defaultSelection,
  summariseSelection,
  toggleOption,
  type Selection,
} from './customization';
import { useAddToCart } from './use-add-to-cart';

const NONE = 'none';

function GroupHint({ group }: { group: MenuOptionGroupDto }) {
  const rule =
    group.selectionType === 'SINGLE'
      ? 'Choose 1'
      : group.minSelect > 0
        ? `Choose ${group.minSelect}–${group.maxSelect}`
        : `Up to ${group.maxSelect}`;
  return (
    <span className="text-xs font-semibold text-charcoal-500">
      {group.isRequired ? 'Required' : 'Optional'} · {rule}
    </span>
  );
}

const optionRow =
  'flex cursor-pointer items-center gap-3 rounded-xl border border-sand-300 bg-paper px-4 py-3 transition-colors hover:border-sand-500 has-[[data-state=checked]]:border-charcoal-950 has-[[data-state=checked]]:bg-ivory has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-55';

interface ItemCustomizerProps {
  item: MenuItemDetailDto;
  onAdded?: () => void;
  className?: string;
}

export function ItemCustomizer({ item, onAdded, className }: ItemCustomizerProps) {
  const addToCart = useAddToCart();
  const baseId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [selection, setSelection] = useState<Selection>(() => defaultSelection(item));
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const summary = useMemo(() => summariseSelection(item, selection), [item, selection]);
  const total = summary.unitPriceMinor * quantity;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!summary.isValid) {
      setShowErrors(true);
      const firstInvalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      firstInvalid?.focus();
      return;
    }
    addToCart({
      menuItemId: item.id,
      slug: item.slug,
      name: item.name,
      imageUrl: item.imageUrl,
      basePriceMinor: item.priceMinor,
      unitPriceMinor: summary.unitPriceMinor,
      quantity,
      options: summary.options,
      specialInstructions: notes.trim() || undefined,
    });
    setQuantity(1);
    setNotes('');
    setShowErrors(false);
    onAdded?.();
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className={cn('flex flex-col gap-7', className)}
      noValidate
    >
      {item.optionGroups.map((group) => {
        const chosen = selection[group.id] ?? [];
        const error = showErrors ? summary.errors[group.id] : undefined;
        const errorId = `${baseId}-group-${group.id}-error`;
        return (
          <fieldset key={group.id} className="space-y-3">
            <legend className="mb-3 flex w-full items-baseline justify-between gap-3">
              <span className="font-display text-xl">{group.name}</span>
              <GroupHint group={group} />
            </legend>
            {group.selectionType === 'SINGLE' ? (
              <RadioGroup
                value={chosen[0] ? String(chosen[0]) : group.isRequired ? '' : NONE}
                onValueChange={(value) =>
                  setSelection((current) => ({
                    ...current,
                    [group.id]: value === NONE ? [] : [Number(value)],
                  }))
                }
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                aria-label={group.name}
              >
                {!group.isRequired ? (
                  <label className={optionRow}>
                    <RadioGroupItem value={NONE} />
                    <span className="flex-1 text-sm font-medium">No, thanks</span>
                  </label>
                ) : null}
                {group.options.map((option) => (
                  <label key={option.id} className={optionRow}>
                    <RadioGroupItem value={String(option.id)} disabled={!option.isAvailable} />
                    <span className="flex-1 text-sm font-medium">
                      {option.name}
                      {!option.isAvailable ? (
                        <span className="ml-2 text-xs text-charcoal-500">Unavailable</span>
                      ) : null}
                    </span>
                    {option.priceDeltaMinor > 0 ? (
                      <span className="text-sm text-charcoal-600 tabular-nums">
                        +{money(option.priceDeltaMinor)}
                      </span>
                    ) : null}
                  </label>
                ))}
              </RadioGroup>
            ) : (
              <div
                className="grid gap-2"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                tabIndex={error ? -1 : undefined}
              >
                {group.options.map((option) => {
                  const checked = chosen.includes(option.id);
                  const atLimit = !checked && chosen.length >= group.maxSelect;
                  return (
                    <label key={option.id} className={optionRow}>
                      <Checkbox
                        checked={checked}
                        disabled={!option.isAvailable || atLimit}
                        onCheckedChange={() =>
                          setSelection((current) => toggleOption(current, group, option.id))
                        }
                      />
                      <span className="flex-1 text-sm font-medium">
                        {option.name}
                        {!option.isAvailable ? (
                          <span className="ml-2 text-xs text-charcoal-500">Unavailable</span>
                        ) : null}
                      </span>
                      {option.priceDeltaMinor > 0 ? (
                        <span className="text-sm text-charcoal-600 tabular-nums">
                          +{money(option.priceDeltaMinor)}
                        </span>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            )}
            <AnimatePresence>
              {error ? (
                <motion.p
                  id={errorId}
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-sm font-medium text-destructive"
                >
                  {error}
                </motion.p>
              ) : null}
            </AnimatePresence>
          </fieldset>
        );
      })}

      <div className="space-y-2">
        <Label htmlFor={`${baseId}-notes`}>
          Notes for the kitchen <span className="font-normal text-charcoal-500">(optional)</span>
        </Label>
        <Textarea
          id={`${baseId}-notes`}
          value={notes}
          onChange={(event) => setNotes(event.target.value.slice(0, 200))}
          placeholder="e.g. no onions, sauce on the side"
          maxLength={200}
          rows={2}
        />
      </div>

      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-3 bg-gradient-to-t from-paper via-paper to-paper/0 px-1 pt-4 pb-1">
        <QuantityStepper
          value={quantity}
          onChange={(value) => setQuantity(Math.max(1, Math.min(MAX_LINE_QUANTITY, value)))}
          label={`quantity of ${item.name}`}
          max={MAX_LINE_QUANTITY}
        />
        <Button
          type="submit"
          variant="ember"
          size="lg"
          className="min-w-0 flex-1 justify-between"
          disabled={!item.isAvailable}
        >
          <span className="inline-flex items-center gap-2">
            <ShoppingBag aria-hidden="true" />
            {item.isAvailable ? 'Add to cart' : 'Sold out today'}
          </span>
          <span className="tabular-nums">{money(total)}</span>
        </Button>
      </div>
    </form>
  );
}
