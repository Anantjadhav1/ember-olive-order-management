import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderOptions } from '@testing-library/react';
import type * as React from 'react';
import { Provider } from 'react-redux';
import { makeStore, type AppStore } from '~/store';

/** Renders UI with the same providers the app uses (fresh store and query client per test). */
export function renderWithProviders(
  ui: React.ReactElement,
  { store = makeStore(), ...options }: RenderOptions & { store?: AppStore } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const result = render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </Provider>,
    options,
  );
  return { ...result, store, queryClient };
}
