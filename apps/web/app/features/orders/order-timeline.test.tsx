import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OrderTimeline } from './order-timeline';

const event = (id: number, toStatus: string, createdAt: string) => ({
  id,
  fromStatus: null,
  toStatus,
  note: null,
  changedBy: null,
  createdAt,
});

describe('OrderTimeline', () => {
  it('marks completed steps and highlights the current one', () => {
    render(
      <OrderTimeline
        order={{
          status: 'PREPARING',
          cancelReason: null,
          statusHistory: [
            event(1, 'PLACED', '2026-10-09T12:00:00Z'),
            event(2, 'CONFIRMED', '2026-10-09T12:03:00Z'),
            event(3, 'PREPARING', '2026-10-09T12:08:00Z'),
          ] as never,
        }}
      />,
    );
    const steps = screen.getAllByRole('listitem');
    expect(steps).toHaveLength(6);
    const current = steps.find((step) => step.getAttribute('aria-current') === 'step')!;
    expect(within(current).getByText('On the fire')).toBeInTheDocument();
    expect(within(current).getByText(/in progress/)).toBeInTheDocument();
    expect(within(steps[0]!).getByText(/completed/)).toBeInTheDocument();
    expect(within(steps[5]!).getByText('Pending')).toBeInTheDocument();
  });

  it('ends the journey with the cancellation and its reason', () => {
    render(
      <OrderTimeline
        order={{
          status: 'CANCELLED',
          cancelReason: 'Ordered by mistake',
          statusHistory: [
            event(1, 'PLACED', '2026-10-09T12:00:00Z'),
            event(2, 'CANCELLED', '2026-10-09T12:02:00Z'),
          ] as never,
        }}
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getByText('Ordered by mistake')).toBeInTheDocument();
    expect(screen.queryByText('Delivered')).not.toBeInTheDocument();
  });
});
