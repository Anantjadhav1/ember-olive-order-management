import { PAYMENT_METHOD_LABELS, type OrderDetailDto } from '@ember-olive/shared';
import { MapPin, Wallet } from 'lucide-react';
import { money } from '~/lib/format';
import { dishImage } from '~/lib/media';

export function OrderItems({ order }: { order: OrderDetailDto }) {
  return (
    <div className="space-y-5">
      <ul className="space-y-4">
        {order.items.map((item) => {
          const image = dishImage(item.imageUrl, '4rem');
          return (
            <li key={item.id} className="flex gap-4">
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
              <div className="min-w-0 flex-1 text-sm">
                <p className="flex justify-between gap-3">
                  <span className="font-semibold">
                    <span className="tabular-nums">{item.quantity} ×</span> {item.name}
                  </span>
                  <span className="shrink-0 tabular-nums">{money(item.lineTotalMinor)}</span>
                </p>
                {item.options.length ? (
                  <p className="text-xs text-charcoal-600">
                    {item.options.map((option) => option.name).join(' · ')}
                  </p>
                ) : null}
                {item.specialInstructions ? (
                  <p className="text-xs text-charcoal-500 italic">“{item.specialInstructions}”</p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <dl className="space-y-2 border-t border-sand-300 pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-charcoal-600">Subtotal</dt>
          <dd className="tabular-nums">{money(order.totals.subtotalMinor)}</dd>
        </div>
        {order.totals.discountMinor > 0 ? (
          <div className="flex justify-between text-olive-600">
            <dt>Discount{order.promoCode ? ` (${order.promoCode})` : ''}</dt>
            <dd className="tabular-nums">−{money(order.totals.discountMinor)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between">
          <dt className="text-charcoal-600">GST</dt>
          <dd className="tabular-nums">{money(order.totals.taxMinor)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-charcoal-600">Delivery</dt>
          <dd className="tabular-nums">
            {order.totals.deliveryFeeMinor ? money(order.totals.deliveryFeeMinor) : 'Free'}
          </dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-sand-300 pt-3">
          <dt className="font-semibold">Total</dt>
          <dd className="font-display text-2xl tabular-nums">{money(order.totals.totalMinor)}</dd>
        </div>
      </dl>
    </div>
  );
}

export function OrderDelivery({ order }: { order: OrderDetailDto }) {
  return (
    <div className="space-y-5 text-sm">
      <div className="flex gap-3">
        <MapPin className="mt-0.5 size-4 shrink-0 text-ember-500" aria-hidden="true" />
        <address className="leading-relaxed not-italic">
          <span className="font-semibold">{order.delivery.recipientName}</span> ·{' '}
          {order.delivery.phone}
          <br />
          {order.delivery.line1}
          {order.delivery.line2 ? `, ${order.delivery.line2}` : ''}
          <br />
          {order.delivery.city}, {order.delivery.state} {order.delivery.postalCode}
          {order.delivery.instructions ? (
            <span className="mt-1 block text-charcoal-600 italic">
              “{order.delivery.instructions}”
            </span>
          ) : null}
        </address>
      </div>
      <div className="flex gap-3">
        <Wallet className="mt-0.5 size-4 shrink-0 text-ember-500" aria-hidden="true" />
        <p>
          {PAYMENT_METHOD_LABELS[order.paymentMethod]} ·{' '}
          <span className="font-semibold">
            {order.paymentStatus === 'PAID'
              ? 'Paid'
              : order.paymentStatus === 'VOID'
                ? 'Not charged'
                : 'Pay on delivery'}
          </span>
        </p>
      </div>
    </div>
  );
}
