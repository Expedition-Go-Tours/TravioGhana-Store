import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { AuthModalProvider, useAuthModal } from './AuthModalContext'
import {
  clearAuthReturnTo,
  identifyAccount,
  signInWithEmail,
} from '../lib/auth'

vi.mock('../lib/auth', () => ({
  identifyAccount: vi.fn(),
  signInWithEmail: vi.fn(),
  registerWithEmail: vi.fn(),
  signInWithGoogleOneTap: vi.fn(),
  googleOneTapSupported: vi.fn(() => false),
  getGoogleClientId: vi.fn(() => ''),
  clearAuthReturnTo: vi.fn(),
  getAuthReturnTo: vi.fn(() => '/somewhere-else'),
}))

vi.mock('../lib/LenisProvider', () => ({ getLenis: () => null }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

/** The page under test: proves the route never changes while the dialog is up. */
function Page() {
  const { openAuth } = useAuthModal()
  const location = useLocation()
  return (
    <div>
      <p data-testid="path">{location.pathname}</p>
      <button
        type="button"
        onClick={() =>
          openAuth({
            mode: 'signup',
            email: 'lead@example.com',
            message: 'Log in or sign up to track your bookings.',
            onSuccess: () => (window as unknown as { __resumed?: boolean }).__resumed = true,
          })
        }
      >
        Pay now
      </button>
    </div>
  )
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/booking/checkout']}>
      <AuthModalProvider>
        <Page />
      </AuthModalProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(identifyAccount).mockResolvedValue('password')
  vi.mocked(signInWithEmail).mockResolvedValue({ id: 'u1', email: 'lead@example.com' })
  delete (window as unknown as { __resumed?: boolean }).__resumed
})

describe('AuthModalProvider', () => {
  it('opens over the current route with the email prefilled and the promo copy', () => {
    renderPage()

    expect(screen.queryByRole('heading', { name: /log in or sign up/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Pay now' }))

    expect(screen.getByRole('heading', { name: /log in or sign up/i })).toBeInTheDocument()
    expect(screen.getByText('Log in or sign up to track your bookings.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email Address')).toHaveValue('lead@example.com')
    // The checkout page is still mounted behind the dialog.
    expect(screen.getByTestId('path')).toHaveTextContent('/booking/checkout')
  })

  it('signs in, closes, stays on the page and resumes the pending action', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Pay now' }))

    fireEvent.click(screen.getByRole('button', { name: 'Continue with email' }))
    await screen.findByRole('heading', { name: /welcome back/i })

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(screen.getByTestId('path')).toHaveTextContent('/booking/checkout')
    expect((window as unknown as { __resumed?: boolean }).__resumed).toBe(true)
    // A stale return-to must not yank the customer off the page.
    expect(clearAuthReturnTo).toHaveBeenCalled()
  })

  it('dismisses without signing in and leaves the page untouched', async () => {
    const onClose = vi.fn()
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Pay now' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByTestId('path')).toHaveTextContent('/booking/checkout')
    expect(onClose).not.toHaveBeenCalled()
    expect((window as unknown as { __resumed?: boolean }).__resumed).toBeUndefined()
  })
})
