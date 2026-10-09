import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryKeys } from '~/lib/api/query-keys';
import { RealtimeBridge, useRealtimeStatus } from './realtime';

/* A minimal stand-in for a Socket.IO client socket. */
type Handler = (...args: unknown[]) => void;
const fakeSocket = {
  handlers: new Map<string, Handler>(),
  on(event: string, handler: Handler) {
    this.handlers.set(event, handler);
    return this;
  },
  emitFromServer(event: string, ...args: unknown[]) {
    act(() => this.handlers.get(event)?.(...args));
  },
  removeAllListeners: vi.fn(),
  disconnect: vi.fn(),
};
const ioMock = vi.fn((..._args: unknown[]) => fakeSocket);
vi.mock('socket.io-client', () => ({ io: (...args: unknown[]) => ioMock(...args) }));

const toastMock = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toastMock }));

function setup(role: 'CUSTOMER' | 'STAFF') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(queryKeys.session, {
    user: { id: 7, role, fullName: 'Asha Rao', email: 'guest@ember-olive.test' },
    csrfToken: 'token',
  });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <RealtimeBridge />
      {children}
    </QueryClientProvider>
  );
  const status = renderHook(() => useRealtimeStatus(), { wrapper });
  const invalidatedKeys = () => invalidate.mock.calls.map(([filters]) => filters?.queryKey);
  return { status, invalidate, invalidatedKeys };
}

beforeEach(() => {
  fakeSocket.handlers.clear();
  vi.clearAllMocks();
});
afterEach(() => vi.clearAllMocks());

describe('RealtimeBridge', () => {
  it('connects with the session cookie and reports the connection state', () => {
    const { status } = setup('CUSTOMER');
    expect(ioMock).toHaveBeenCalledWith(expect.objectContaining({ withCredentials: true }));
    expect(status.result.current).toBe('connecting');

    fakeSocket.emitFromServer('connect');
    expect(status.result.current).toBe('connected');

    fakeSocket.emitFromServer('disconnect', 'transport close');
    expect(status.result.current).toBe('disconnected');
  });

  it('refetches the order and tells the customer what changed', () => {
    const { invalidatedKeys } = setup('CUSTOMER');
    fakeSocket.emitFromServer('order:updated', {
      orderNumber: 'EO-ABCD12',
      status: 'PREPARING',
      previousStatus: 'CONFIRMED',
      updatedAt: '2026-10-09T12:00:00.000Z',
    });
    expect(invalidatedKeys()).toEqual(
      expect.arrayContaining([queryKeys.orders.detail('EO-ABCD12'), queryKeys.orders.all]),
    );
    expect(toastMock).toHaveBeenCalledWith(
      expect.stringContaining('EO-ABCD12'),
      expect.objectContaining({ description: expect.any(String) }),
    );
  });

  it('only announces new orders to staff', () => {
    setup('CUSTOMER');
    fakeSocket.emitFromServer('order:created', { orderNumber: 'EO-NEW001', status: 'PLACED' });
    expect(toastMock.success).not.toHaveBeenCalled();

    fakeSocket.handlers.clear();
    const staff = setup('STAFF');
    fakeSocket.emitFromServer('order:created', { orderNumber: 'EO-NEW001', status: 'PLACED' });
    expect(toastMock.success).toHaveBeenCalledWith('New order EO-NEW001', expect.anything());
    expect(staff.invalidatedKeys()).toContainEqual(queryKeys.staff.all);
  });

  it('re-checks the session when the server closes the connection', () => {
    const { invalidatedKeys } = setup('CUSTOMER');
    fakeSocket.emitFromServer('connect');
    fakeSocket.emitFromServer('disconnect', 'io server disconnect');
    expect(invalidatedKeys()).toContainEqual(queryKeys.session);
  });
});
