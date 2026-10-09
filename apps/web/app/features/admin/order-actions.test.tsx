import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/render';
import { OrderActions } from './order-actions';

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

afterEach(() => vi.unstubAllGlobals());

describe('OrderActions', () => {
  it('offers only the transitions the API allowed', () => {
    renderWithProviders(<OrderActions orderNumber="EO-ABCD12" allowed={['PREPARING']} />);
    expect(screen.getByRole('button', { name: 'Start preparing' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('renders nothing when no transition is allowed', () => {
    const { container } = renderWithProviders(
      <OrderActions orderNumber="EO-ABCD12" allowed={[]} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('requires a reason before cancelling and sends it to the API', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ data: { orderNumber: 'EO-ABCD12', status: 'CANCELLED' } }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithProviders(
      <OrderActions orderNumber="EO-ABCD12" allowed={['CONFIRMED', 'CANCELLED']} />,
    );

    await user.click(screen.getByRole('button', { name: 'Cancel order EO-ABCD12' }));
    const confirm = await screen.findByRole('button', { name: 'Cancel order' });
    expect(confirm).toBeDisabled();

    await user.type(screen.getByLabelText('Reason shown to the customer'), 'Out of lamb');
    expect(confirm).toBeEnabled();
    await user.click(confirm);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/admin/orders/EO-ABCD12/status');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(String(init.body))).toEqual({ status: 'CANCELLED', note: 'Out of lamb' });
  });
});
