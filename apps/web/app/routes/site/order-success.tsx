import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Copy } from 'lucide-react';
import { motion } from 'motion/react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { ErrorState, PageSkeleton } from '~/components/feedback/states';
import { Button } from '~/components/ui/button';
import { requireSession, useSession } from '~/features/auth/session';
import { OrderItems } from '~/features/orders/order-details';
import { orderDetailQuery } from '~/features/orders/queries';
import { formatTime } from '~/lib/format';
import type { Route } from './+types/order-success';

export function meta({ params }: Route.MetaArgs) {
  return [{ title: `Order ${params.orderId} confirmed · EMBER & OLIVE` }];
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  await requireSession(request);
  return null;
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
  return <PageSkeleton />;
}

const NEXT_STEPS = [
  {
    title: 'The kitchen accepts it',
    body: 'Usually within a couple of minutes. You can still cancel until then.',
  },
  {
    title: 'We cook it over the fire',
    body: 'Every dish is made to order. Follow each stage live.',
  },
  { title: 'A rider brings it to you', body: 'Pay the rider in cash or by card at your door.' },
];

function AnimatedCheck() {
  return (
    <svg viewBox="0 0 64 64" className="size-20" aria-hidden="true">
      <motion.circle
        cx="32"
        cy="32"
        r="30"
        fill="var(--color-olive-500)"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        style={{ transformOrigin: 'center' }}
      />
      <motion.path
        d="M19 33.5 28 42l17-19"
        fill="none"
        stroke="white"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay: 0.25, duration: 0.5, ease: 'easeOut' }}
      />
    </svg>
  );
}

export default function OrderSuccessPage() {
  const { orderId = '' } = useParams();
  const { user } = useSession();
  const { data: order, isPending, isError, error, refetch } = useQuery(orderDetailQuery(orderId));

  if (isPending) return <PageSkeleton />;
  if (isError) {
    return (
      <div className="container-page py-16">
        <ErrorState error={error} onRetry={() => void refetch()} />
      </div>
    );
  }

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(order.orderNumber);
      toast.success('Order number copied');
    } catch {
      toast.error('Could not copy. Your order number is ' + order.orderNumber);
    }
  };

  return (
    <div className="container-page grid gap-12 py-14 lg:grid-cols-[1.2fr_1fr]">
      <section aria-labelledby="success-title" className="space-y-8">
        <AnimatedCheck />
        <div className="space-y-4">
          <p className="eyebrow text-olive-600">Order placed</p>
          <h1 id="success-title" className="font-display text-display-lg text-balance">
            Thank you, {user?.fullName.split(' ')[0] ?? 'friend'}.{' '}
            <span className="text-ember-600 italic">The fire is on.</span>
          </h1>
          <p className="text-lg text-charcoal-700" role="status">
            We have your order and we’ll let you know at every step. Estimated delivery around{' '}
            <strong>
              {order.estimatedDeliveryAt ? formatTime(order.estimatedDeliveryAt) : 'soon'}
            </strong>
            .
          </p>
        </div>
        <div className="inline-flex items-center gap-3 rounded-2xl border border-sand-300 bg-paper px-5 py-4">
          <span className="text-sm text-charcoal-600">Order number</span>
          <span className="font-display text-2xl tabular-nums" data-testid="order-number">
            {order.orderNumber}
          </span>
          <button
            type="button"
            onClick={() => void copyNumber()}
            className="inline-flex size-9 items-center justify-center rounded-full hover:bg-sand"
            aria-label="Copy order number"
          >
            <Copy className="size-4" aria-hidden="true" />
          </button>
        </div>
        <ol className="space-y-4">
          {NEXT_STEPS.map((step, index) => (
            <motion.li
              key={step.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 + index * 0.12 }}
              className="flex gap-4"
            >
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-sand font-display text-sm">
                {index + 1}
              </span>
              <span>
                <span className="block font-semibold">{step.title}</span>
                <span className="text-sm text-charcoal-600">{step.body}</span>
              </span>
            </motion.li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="ember" size="lg">
            <Link to={`/track-order/${order.orderNumber}`}>
              Track your order <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/menu">Back to the menu</Link>
          </Button>
        </div>
      </section>
      <aside
        aria-labelledby="receipt-title"
        className="h-fit rounded-2xl border border-sand-300 bg-paper p-6 sm:p-8"
      >
        <h2 id="receipt-title" className="mb-6 font-display text-display-sm">
          Receipt
        </h2>
        <OrderItems order={order} />
      </aside>
    </div>
  );
}
