import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useGoogleOneTapLogin } from '@react-oauth/google'
import AuthForm from './AuthForm'
import {
  identifyAccount,
  registerWithEmail,
  signInWithEmail,
  signInWithGoogleOneTap,
  googleOneTapSupported,
  getGoogleClientId,
} from '../lib/auth'

vi.mock('../lib/auth', () => ({
  identifyAccount: vi.fn(),
  signInWithEmail: vi.fn(),
  registerWithEmail: vi.fn(),
  signInWithGoogleOneTap: vi.fn(),
  signInWithGoogle: vi.fn(() => Promise.resolve({ redirected: true })),
  googleOneTapSupported: vi.fn(() => true),
  getGoogleClientId: vi.fn(() => 'test-client-id'),
  clearAuthReturnTo: vi.fn(),
  getAuthReturnTo: vi.fn(() => null),
}))

// Lenis is the page's smooth-scroll engine; the modal must stop it while open.
const lenis = vi.hoisted(() => ({ stop: vi.fn(), start: vi.fn() }))
vi.mock('../lib/LenisProvider', () => ({ getLenis: () => lenis }))

// The auth modal must never run One Tap — the homepage GoogleOneTapPrompt is
// the single owner. If AuthForm ever imports this module again, these spies
// catch it.
vi.mock('@react-oauth/google', () => ({
  GoogleOAuthProvider: vi.fn(({ children }: { children?: unknown }) => children),
  useGoogleOneTapLogin: vi.fn(),
  // GIS credential button: stands in for the iframe and hands back a credential
  // exactly like a real click-through popup would.
  GoogleLogin: vi.fn(({ onSuccess }: { onSuccess: (r: { credential: string }) => void }) => (
    <button type="button" onClick={() => onSuccess({ credential: 'test-credential' })}>
      Continue with Google
    </button>
  )),
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

function renderAuth(props: Partial<Parameters<typeof AuthForm>[0]> = {}) {
  return render(
    <MemoryRouter>
      <AuthForm {...props} />
    </MemoryRouter>,
  )
}

async function goToPasswordStep(email = 'ada@example.com') {
  fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: email } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue with email' }))
  await screen.findByRole('heading', { name: /welcome back/i })
}

async function goToSignupStep(email = 'new@example.com') {
  vi.mocked(identifyAccount).mockResolvedValue('new')
  fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: email } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue with email' }))
  await screen.findByRole('heading', { name: /create your account/i })
}

beforeEach(() => {
  vi.clearAllMocks()
  lenis.stop.mockClear()
  lenis.start.mockClear()
  vi.mocked(identifyAccount).mockResolvedValue('password')
  vi.mocked(signInWithEmail).mockResolvedValue({ id: 'u1', email: 'ada@example.com' })
  vi.mocked(registerWithEmail).mockResolvedValue({ id: 'u1', email: 'ada@example.com' })
  vi.mocked(signInWithGoogleOneTap).mockResolvedValue({ id: 'u1' })
  vi.mocked(googleOneTapSupported).mockReturnValue(true)
  vi.mocked(getGoogleClientId).mockReturnValue('test-client-id')
})

describe('AuthForm', () => {
  it('opens on the email-first step', () => {
    renderAuth()

    expect(screen.getByRole('heading', { name: /log in or sign up/i })).toBeInTheDocument()
    expect(screen.getByLabelText('Email Address')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue with email' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Terms & Conditions' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toBeInTheDocument()
  })

  it('prefills the email carried by the guest upsell', () => {
    renderAuth({ initialEmail: 'guest@example.com' })
    expect(screen.getByLabelText('Email Address')).toHaveValue('guest@example.com')
  })

  it('asks for a password when the address has an account', async () => {
    renderAuth()
    await goToPasswordStep()

    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(identifyAccount).toHaveBeenCalledWith('ada@example.com')
  })

  it('signs in with the password and remembers the session', async () => {
    renderAuth()
    await goToPasswordStep()

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    await waitFor(() => {
      expect(signInWithEmail).toHaveBeenCalledWith('ada@example.com', 'password123', { remember: true })
    })
  })

  it('shows the API error inline when the password is rejected', async () => {
    vi.mocked(signInWithEmail).mockRejectedValue(new Error('Invalid email or password'))
    renderAuth()
    await goToPasswordStep()

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument()
  })

  it('creates an account when the address is new', async () => {
    renderAuth()
    await goToSignupStep()

    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Ada Lovelace' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }))

    await waitFor(() => {
      expect(registerWithEmail).toHaveBeenCalledWith('Ada Lovelace', 'new@example.com', 'password123')
    })
  })

  it('blocks a short sign-up password', async () => {
    renderAuth()
    await goToSignupStep()

    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Ada Lovelace' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }))

    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument()
    expect(registerWithEmail).not.toHaveBeenCalled()
  })

  it('points a social-only account at Google', async () => {
    vi.mocked(identifyAccount).mockResolvedValue('google_only')
    renderAuth()

    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'ada@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue with email' }))

    expect(
      await screen.findByText(/this account uses google sign-in/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
  })

  it('shows an identify failure inline', async () => {
    vi.mocked(identifyAccount).mockRejectedValue(new Error('Too many attempts.'))
    renderAuth()

    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'ada@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue with email' }))

    expect(await screen.findByText('Too many attempts.')).toBeInTheDocument()
  })

  it('goes back to the email step from a password step', async () => {
    renderAuth()
    await goToPasswordStep()

    fireEvent.click(screen.getByRole('button', { name: /use a different email/i }))

    expect(screen.getByRole('heading', { name: /log in or sign up/i })).toBeInTheDocument()
    expect(screen.getByLabelText('Email Address')).toBeInTheDocument()
  })

  it('toggles password visibility', async () => {
    renderAuth()
    await goToPasswordStep()

    const input = screen.getByLabelText('Password') as HTMLInputElement
    expect(input.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: /show password/i }))
    expect(input.type).toBe('text')
    fireEvent.click(screen.getByRole('button', { name: /hide password/i }))
    expect(input.type).toBe('password')
  })

  it('freezes Lenis and marks the sheet as an inner scroller while open', () => {
    renderAuth()

    expect(lenis.stop).toHaveBeenCalled()
    expect(document.querySelector('.auth-dialog')?.hasAttribute('data-lenis-prevent')).toBe(true)
  })

  it('closes through onBack after the exit animation', async () => {
    const onBack = vi.fn()
    renderAuth({ onBack })

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(onBack).toHaveBeenCalledTimes(1))
  })

  it('signs in with the Google credential without leaving the page', async () => {
    renderAuth()

    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))

    await waitFor(() => {
      expect(signInWithGoogleOneTap).toHaveBeenCalledWith('test-credential', { remember: true })
    })
  })

  it('never runs Google One Tap — the homepage prompt is the single owner', () => {
    renderAuth()

    expect(vi.mocked(useGoogleOneTapLogin)).not.toHaveBeenCalled()
  })
})
