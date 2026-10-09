import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../test/render';
import LoginPage from './login';

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

function renderLogin() {
  const Stub = createRoutesStub([
    { path: '/account/login', Component: LoginPage },
    { path: '/menu', Component: () => <h1>Menu page</h1> },
    { path: '/checkout', Component: () => <h1>Checkout page</h1> },
  ]);
  return renderWithProviders(<Stub initialEntries={['/account/login?redirect=/checkout']} />);
}

afterEach(() => vi.unstubAllGlobals());

describe('LoginPage', () => {
  it('validates the form before calling the API', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderLogin();

    await user.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the API error for wrong credentials', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          {
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'That email and password combination is not correct.',
            },
          },
          { status: 401 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.type(await screen.findByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password-1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('not correct');
  });

  it('signs in and returns to the requested page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          data: {
            user: {
              id: 1,
              email: 'asha@example.com',
              fullName: 'Asha Rao',
              phone: null,
              role: 'CUSTOMER',
              createdAt: '',
            },
            csrfToken: 'token',
          },
        }),
      ),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.type(await screen.findByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'olive-oil-42');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Checkout page' })).toBeInTheDocument(),
    );
  });
});
