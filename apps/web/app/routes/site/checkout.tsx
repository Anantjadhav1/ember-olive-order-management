import { zodResolver } from '@hookform/resolvers/zod';
import {
  addressInputSchema,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  personNameSchema,
  phoneSchema,
  type AddressDto,
  type ApiData,
  type OrderDetailDto,
  type PaymentMethod,
  type PlaceOrderInput,
  type UserDto,
} from '@ember-olive/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Banknote, CreditCard, Lock, MapPin, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { EmptyState, ErrorState, PageSkeleton } from '~/components/feedback/states';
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
import { Button } from '~/components/ui/button';
import { Checkbox, RadioGroup, RadioGroupItem } from '~/components/ui/controls';
import { controlA11y, Field } from '~/components/ui/field';
import { Input, Textarea } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { AddressFields } from '~/features/account/address-fields';
import { addressesQuery, emptyAddress, type AddressDraft } from '~/features/account/addresses';
import { requireSession, useSession } from '~/features/auth/session';
import { OrderSummary } from '~/features/cart/order-summary';
import { PromoCodeForm } from '~/features/cart/promo-code-form';
import { toQuoteInput, useCartQuote } from '~/features/cart/use-cart-quote';
import { publicConfigQuery } from '~/features/menu/queries';
import { apiRequest } from '~/lib/api/client';
import { getErrorMessage, isApiError } from '~/lib/api/errors';
import { queryKeys } from '~/lib/api/query-keys';
import { money } from '~/lib/format';
import { applyServerErrors } from '~/lib/forms';
import { cn } from '~/lib/utils';
import { useAppDispatch, useAppSelector } from '~/store';
import {
  clearCart,
  selectCartHydrated,
  selectCartLines,
  selectPromoCode,
} from '~/store/cart-slice';
import type { Route } from './+types/checkout';

export function meta() {
  return [{ title: 'Checkout · EMBER & OLIVE' }];
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  await requireSession(request);
  return null;
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
  return <PageSkeleton />;
}

const checkoutSchema = z
  .object({
    contact: z.object({ fullName: personNameSchema, phone: phoneSchema }),
    deliveryMode: z.enum(['saved', 'new']),
    addressId: z.string(),
    address: z.object({
      label: z.string(),
      recipientName: z.string(),
      phone: z.string(),
      line1: z.string(),
      line2: z.string(),
      city: z.string(),
      state: z.string(),
      postalCode: z.string(),
    }),
    saveAddress: z.boolean(),
    deliveryInstructions: z.string().trim().max(500, 'Keep instructions under 500 characters'),
    paymentMethod: z.enum(PAYMENT_METHODS),
  })
  .superRefine((value, ctx) => {
    if (value.deliveryMode === 'saved' && !value.addressId) {
      ctx.addIssue({ code: 'custom', path: ['addressId'], message: 'Choose a delivery address' });
    }
    if (value.deliveryMode === 'new') {
      const result = addressInputSchema.safeParse(value.address);
      if (!result.success) {
        for (const issue of result.error.issues) {
          ctx.addIssue({
            code: 'custom',
            path: ['address', ...issue.path.map(String)],
            message: issue.message,
          });
        }
      }
    }
  });

type CheckoutForm = z.infer<typeof checkoutSchema>;

const PAYMENT_DETAILS: Record<PaymentMethod, { icon: React.ReactNode; description: string }> = {
  CASH_ON_DELIVERY: {
    icon: <Banknote className="size-5" aria-hidden="true" />,
    description: 'Pay the rider in cash when your food arrives.',
  },
  CARD_ON_DELIVERY: {
    icon: <CreditCard className="size-5" aria-hidden="true" />,
    description: 'The rider brings a card machine. Tap or insert at the door.',
  },
};

const SERVER_FIELD_MAP: Record<
  string,
  `address.${keyof AddressDraft}` | 'contact.fullName' | 'contact.phone' | 'addressId'
> = {
  'contact.fullName': 'contact.fullName',
  'contact.phone': 'contact.phone',
  'delivery.addressId': 'addressId',
  'delivery.address.recipientName': 'address.recipientName',
  'delivery.address.phone': 'address.phone',
  'delivery.address.line1': 'address.line1',
  'delivery.address.line2': 'address.line2',
  'delivery.address.city': 'address.city',
  'delivery.address.state': 'address.state',
  'delivery.address.postalCode': 'address.postalCode',
  'delivery.address.label': 'address.label',
};

function SectionTitle({ step, children }: { step: number; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-3 font-display text-display-sm">
      <span className="inline-flex size-8 items-center justify-center rounded-full bg-charcoal-950 font-sans text-sm font-bold text-ivory">
        {step}
      </span>
      {children}
    </h2>
  );
}

function DeliverySection({
  form,
  addresses,
}: {
  form: UseFormReturn<CheckoutForm>;
  addresses: AddressDto[];
}) {
  const mode = useWatch({ control: form.control, name: 'deliveryMode' });
  const saveAddress = useWatch({ control: form.control, name: 'saveAddress' });
  const addressError = form.formState.errors.addressId?.message;
  return (
    <section
      aria-labelledby="delivery-heading"
      className="space-y-6 rounded-2xl border border-sand-300 bg-paper p-6 sm:p-8"
    >
      <SectionTitle step={2}>
        <span id="delivery-heading">Delivery</span>
      </SectionTitle>
      <Controller
        control={form.control}
        name="addressId"
        render={({ field }) => (
          <RadioGroup
            value={mode === 'new' ? 'new' : field.value}
            onValueChange={(value) => {
              if (value === 'new') {
                form.setValue('deliveryMode', 'new');
              } else {
                form.setValue('deliveryMode', 'saved');
                field.onChange(value);
              }
            }}
            aria-label="Delivery address"
            aria-invalid={addressError ? true : undefined}
            className="gap-3"
          >
            {addresses.map((address) => (
              <label
                key={address.id}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-sand-300 p-4 transition-colors has-[[data-state=checked]]:border-charcoal-950 has-[[data-state=checked]]:bg-ivory"
              >
                <RadioGroupItem value={String(address.id)} className="mt-0.5" />
                <span className="text-sm leading-relaxed">
                  <span className="flex items-center gap-2 font-semibold">
                    <MapPin className="size-4 text-ember-500" aria-hidden="true" /> {address.label}
                  </span>
                  {address.recipientName}, {address.line1}
                  {address.line2 ? `, ${address.line2}` : ''}, {address.city} {address.postalCode}
                </span>
              </label>
            ))}
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-sand-500 p-4 has-[[data-state=checked]]:border-charcoal-950 has-[[data-state=checked]]:bg-ivory">
              <RadioGroupItem value="new" />
              <span className="text-sm font-semibold">Deliver to a new address</span>
            </label>
          </RadioGroup>
        )}
      />
      {addressError ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {addressError}
        </p>
      ) : null}
      {mode === 'new' ? (
        <div className="space-y-5 border-t border-sand-300 pt-6">
          <AddressFields form={form} idPrefix="checkout-address" />
          <div className="flex items-center gap-3">
            <Checkbox
              id="save-address"
              checked={saveAddress}
              onCheckedChange={(checked) => form.setValue('saveAddress', checked === true)}
            />
            <Label htmlFor="save-address" className="font-medium">
              Save this address to my account
            </Label>
          </div>
        </div>
      ) : null}
      <Field
        id="instructions"
        label="Instructions for the rider"
        optional
        error={form.formState.errors.deliveryInstructions?.message}
      >
        <Textarea
          {...controlA11y('instructions', form.formState.errors.deliveryInstructions?.message)}
          rows={2}
          maxLength={500}
          placeholder="Gate code, landmark, “call on arrival”…"
          {...form.register('deliveryInstructions')}
        />
      </Field>
    </section>
  );
}

function CheckoutForm({ user, addresses }: { user: UserDto; addresses: AddressDto[] }) {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const lines = useAppSelector(selectCartLines);
  const promoCode = useAppSelector(selectPromoCode);
  const { quote, isPending: quotePending, isStale, refetch } = useCartQuote();
  const { data: config } = useQuery(publicConfigQuery());
  // One key per checkout visit: retries and double clicks can never create two orders.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [confirming, setConfirming] = useState<CheckoutForm | null>(null);

  const defaultAddress = addresses.find((address) => address.isDefault) ?? addresses[0];
  const form = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      contact: { fullName: user.fullName, phone: user.phone ?? '' },
      deliveryMode: defaultAddress ? 'saved' : 'new',
      addressId: defaultAddress ? String(defaultAddress.id) : '',
      address: emptyAddress({ recipientName: user.fullName, phone: user.phone ?? '' }),
      saveAddress: true,
      deliveryInstructions: '',
      paymentMethod: 'CASH_ON_DELIVERY',
    },
  });
  const { errors } = form.formState;

  const placeOrder = useMutation({
    mutationFn: async (values: CheckoutForm) => {
      const cart = toQuoteInput(lines, promoCode);
      const payload: PlaceOrderInput = {
        items: cart.items,
        promoCode: cart.promoCode,
        contact: values.contact,
        delivery:
          values.deliveryMode === 'saved'
            ? { mode: 'saved', addressId: Number(values.addressId) }
            : { mode: 'new', address: values.address, saveAddress: values.saveAddress },
        deliveryInstructions: values.deliveryInstructions || undefined,
        paymentMethod: values.paymentMethod,
        idempotencyKey,
      };
      return (
        await apiRequest<ApiData<OrderDetailDto>>('/orders', { method: 'POST', json: payload })
      ).data;
    },
    onSuccess: async (order) => {
      queryClient.setQueryData(queryKeys.orders.detail(order.orderNumber), order);
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.addresses });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
      await navigate(`/order-success/${order.orderNumber}`, { replace: true });
      dispatch(clearCart());
    },
    onError: (error) => {
      setConfirming(null);
      if (isApiError(error) && error.code === 'CART_CHANGED') {
        void refetch();
        toast.error('Your cart changed', { description: error.message });
        return;
      }
      if (!applyServerErrors(error, form.setError, SERVER_FIELD_MAP)) {
        toast.error('We could not place your order', { description: getErrorMessage(error) });
      }
    },
  });

  const canPlace = Boolean(quote?.canCheckout) && !isStale && !(promoCode && quote?.promoError);
  const deliverySummary = (values: CheckoutForm) => {
    if (values.deliveryMode === 'new') {
      return `${values.address.line1}, ${values.address.city} ${values.address.postalCode}`;
    }
    const address = addresses.find((entry) => String(entry.id) === values.addressId);
    return address ? `${address.line1}, ${address.city} ${address.postalCode}` : '';
  };

  return (
    <div className="container-page py-12">
      <header className="mb-10">
        <p className="eyebrow text-ember-600">Almost there</p>
        <h1 className="mt-3 font-display text-display-lg">Checkout</h1>
      </header>

      <form
        noValidate
        onSubmit={form.handleSubmit((values) => setConfirming(values))}
        className="grid items-start gap-10 lg:grid-cols-[1fr_26rem]"
      >
        <div className="space-y-8">
          <section
            aria-labelledby="contact-heading"
            className="space-y-6 rounded-2xl border border-sand-300 bg-paper p-6 sm:p-8"
          >
            <SectionTitle step={1}>
              <span id="contact-heading">Contact</span>
            </SectionTitle>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="contact-name" label="Full name" error={errors.contact?.fullName?.message}>
                <Input
                  {...controlA11y('contact-name', errors.contact?.fullName?.message)}
                  autoComplete="name"
                  {...form.register('contact.fullName')}
                />
              </Field>
              <Field
                id="contact-phone"
                label="Mobile number"
                error={errors.contact?.phone?.message}
              >
                <Input
                  {...controlA11y('contact-phone', errors.contact?.phone?.message)}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  {...form.register('contact.phone')}
                />
              </Field>
            </div>
            <p className="text-sm text-charcoal-600">Order updates go to {user.email}.</p>
          </section>

          <DeliverySection form={form} addresses={addresses} />

          <section
            aria-labelledby="payment-heading"
            className="space-y-6 rounded-2xl border border-sand-300 bg-paper p-6 sm:p-8"
          >
            <SectionTitle step={3}>
              <span id="payment-heading">Payment</span>
            </SectionTitle>
            <p className="flex items-start gap-2 rounded-xl border border-[#c9d6e2] bg-[#eef3f7] px-4 py-3 text-sm text-info">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Demo checkout.</strong> No payment is taken online and no card details are
                ever requested. You settle the bill with the rider on delivery.
              </span>
            </p>
            <Controller
              control={form.control}
              name="paymentMethod"
              render={({ field }) => (
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  aria-label="Payment method"
                  className="gap-3 sm:grid-cols-2"
                >
                  {PAYMENT_METHODS.map((method) => (
                    <label
                      key={method}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-sand-300 p-4 has-[[data-state=checked]]:border-charcoal-950 has-[[data-state=checked]]:bg-ivory"
                    >
                      <RadioGroupItem value={method} className="mt-0.5" />
                      <span className="space-y-1 text-sm">
                        <span className="flex items-center gap-2 font-semibold">
                          {PAYMENT_DETAILS[method].icon}
                          {PAYMENT_METHOD_LABELS[method]}
                        </span>
                        <span className="block text-charcoal-600">
                          {PAYMENT_DETAILS[method].description}
                        </span>
                      </span>
                    </label>
                  ))}
                </RadioGroup>
              )}
            />
          </section>
        </div>

        <aside
          aria-labelledby="checkout-summary"
          className="space-y-6 rounded-2xl border border-sand-300 bg-paper p-6 lg:sticky lg:top-28"
        >
          <h2 id="checkout-summary" className="font-display text-display-sm">
            Your order
          </h2>
          <ul className="max-h-72 space-y-3 overflow-y-auto pr-1 text-sm" data-lenis-prevent>
            {lines.map((line, index) => (
              <li key={line.lineId} className="flex justify-between gap-3">
                <span>
                  <span className="font-semibold tabular-nums">{line.quantity} ×</span> {line.name}
                  {line.options.length ? (
                    <span className="block text-xs text-charcoal-600">
                      {line.options.map((option) => option.name).join(' · ')}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 tabular-nums">
                  {money(
                    quote?.lines[index]?.lineTotalMinor ?? line.unitPriceMinor * line.quantity,
                  )}
                </span>
              </li>
            ))}
          </ul>
          {quote?.issues.length ? (
            <p role="alert" className="flex items-start gap-2 text-sm font-medium text-destructive">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Some items are unavailable.{' '}
                <Link to="/cart" className="underline">
                  Review your cart
                </Link>
                .
              </span>
            </p>
          ) : null}
          <PromoCodeForm quote={quote} />
          <OrderSummary
            quote={quote}
            isLoading={quotePending}
            freeDeliveryThresholdMinor={config?.freeDeliveryThresholdMinor}
            taxRateBps={config?.taxRateBps}
            compact
          />
          <Button
            type="submit"
            variant="ember"
            size="lg"
            className="w-full justify-between"
            disabled={!canPlace}
          >
            <span>Review &amp; place order</span>
            <span className="tabular-nums">{quote ? money(quote.totals.totalMinor) : '—'}</span>
          </Button>
        </aside>
      </form>

      <AlertDialog
        open={Boolean(confirming)}
        onOpenChange={(open) => !open && !placeOrder.isPending && setConfirming(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm your order</AlertDialogTitle>
            <AlertDialogDescription>
              Please check the details before we fire up the kitchen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {confirming && quote ? (
            <dl className="space-y-3 rounded-xl bg-sand/60 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-charcoal-600">Deliver to</dt>
                <dd className="text-right font-medium">{deliverySummary(confirming)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-charcoal-600">Payment</dt>
                <dd className="font-medium">
                  {PAYMENT_METHOD_LABELS[confirming.paymentMethod]} (pay on delivery)
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-sand-400 pt-3">
                <dt className="font-semibold">Total to pay</dt>
                <dd className="font-display text-xl tabular-nums">
                  {money(quote.totals.totalMinor)}
                </dd>
              </div>
            </dl>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={placeOrder.isPending}>Go back</AlertDialogCancel>
            <AlertDialogAction
              variant="ember"
              disabled={placeOrder.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (confirming) placeOrder.mutate(confirming);
              }}
              className={cn(placeOrder.isPending && 'opacity-70')}
            >
              {placeOrder.isPending ? 'Placing order…' : 'Place order'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function CheckoutPage() {
  const { user } = useSession();
  const hydrated = useAppSelector(selectCartHydrated);
  const lines = useAppSelector(selectCartLines);
  const addresses = useQuery(addressesQuery);

  if (!user || !hydrated || addresses.isPending) return <PageSkeleton />;
  if (addresses.isError) {
    return (
      <div className="container-page py-16">
        <ErrorState error={addresses.error} onRetry={() => void addresses.refetch()} />
      </div>
    );
  }
  if (!lines.length) {
    return (
      <div className="container-page py-section">
        <EmptyState
          icon={<ShoppingBag className="size-6" aria-hidden="true" />}
          title="Your cart is empty"
          description="Add a few dishes before checking out."
          action={
            <Button asChild variant="ember">
              <Link to="/menu">Browse the menu</Link>
            </Button>
          }
        />
      </div>
    );
  }
  return <CheckoutForm user={user} addresses={addresses.data} />;
}
