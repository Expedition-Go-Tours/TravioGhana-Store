import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, format } from 'date-fns'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { ApiAvailability, ApiQuote, ApiStay, ApiStayBooking } from '../lib/staysApi'
import StayCheckoutPage from './StayCheckoutPage'

const api = vi.hoisted(() => ({
  getStay: vi.fn(),
  getAvailability: vi.fn(),
  quoteStay: vi.fn(),
  createStayBooking: vi.fn(),
  getStayBooking: vi.fn(),
  toastError: vi.fn(),
}))

const testCapabilities = {
  stripe: { available: true, mode: 'test' as const, publishableKey: 'pk_test_stays' },
  paypal: { available: true, reason: null, currencies: ['USD'], mode: 'sandbox' as const },
}

const capabilityState = vi.hoisted(() => ({
  data: {
    stripe: { available: true, mode: 'test' as 'test' | 'live', publishableKey: 'pk_test_stays' as string | null },
    paypal: { available: true, reason: null, currencies: ['USD'], mode: 'sandbox' as 'sandbox' | 'live' },
  },
}))

vi.mock('../lib/staysApi', () => api)
vi.mock('../hooks/useStays', () => ({ useStaysVersion: () => 0 }))
vi.mock('../hooks/useExpeditionBookings', () => ({
  usePaymentCapabilities: () => ({
    data: capabilityState.data,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))
vi.mock('../hooks/useAuthUser', () => ({
  useAuthUser: () => ({ id: 'user-1', name: 'Test Guest', email: 'guest@example.com' }),
}))
vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ promptSignIn: vi.fn() }),
}))
vi.mock('../components/stays/StayPaymentPanel', () => ({
  default: () => <div>PAYMENT PANEL</div>,
}))
vi.mock('../components/SEO', () => ({ default: () => null }))
vi.mock('sonner', () => ({
  toast: { error: (...args: unknown[]) => api.toastError(...args), success: vi.fn() },
}))

const stay: ApiStay = {
  id: 'stay-1',
  slug: 'test-stay',
  name: 'Test Stay',
  type: 'Hotel',
  city: 'Accra',
  area: 'Ridge',
  country: 'Ghana',
  address: '1 Test Road',
  photos: [],
  coverPhoto: null,
  features: ['Free Wi-Fi', 'Air conditioning', 'Kitchen', 'Flat-screen TV'],
  categories: ['hotels'],
  priceGhs: 1550,
  priceUsd: 100,
  roomCount: 1,
  maxGuests: 2,
}

const availability: ApiAvailability = {
  propertyId: 'stay-1',
  slug: 'test-stay',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  travellers: { adults: 2, childAges: [], totalGuests: 2 },
  rooms: [{
    id: 'room-1',
    name: 'Standard Room',
    kind: 'Standard',
    adults: 2,
    children: 0,
    available: true,
    ratePlans: [{
      ratePlanId: 'plan-1',
      ratePlanName: 'Flexible rate',
      available: true,
      amount: 200,
      sourceAmount: 3100,
      sourceCurrency: 'GHS',
      fxRate: 15.5,
      cancellationPolicy: { cancellation: 'Free cancellation', freeCancellationHours: 24 },
    }],
  }],
  currency: 'USD',
}

const quote: ApiQuote = {
  propertyId: 'stay-1',
  slug: 'test-stay',
  roomId: 'room-1',
  roomName: 'Standard Room',
  ratePlanId: 'plan-1',
  ratePlanName: 'Flexible rate',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  total: 3100,
  currency: 'USD',
  sourceCurrency: 'GHS',
  sourceAmount: 3100,
  amount: 200,
  fxRate: 15.5,
  cancellationPolicy: { cancellation: 'Free cancellation', freeCancellationHours: 24 },
}

const booking: ApiStayBooking = {
  id: 'booking-1',
  bookingNumber: 'TRG-S-1',
  propertyId: 'stay-1',
  propertyName: 'Test Stay',
  guestName: 'Test Guest',
  guestEmail: 'guest@example.com',
  roomId: 'room-1',
  roomName: 'Standard Room',
  ratePlanId: 'plan-1',
  ratePlanName: 'Flexible rate',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  guests: 2,
  amount: 200,
  currency: 'USD',
  status: 'NEW',
  paymentStatus: 'PENDING',
  paymentTiming: 'now',
}

beforeEach(() => {
  vi.clearAllMocks()
  capabilityState.data = {
    stripe: { ...testCapabilities.stripe },
    paypal: { ...testCapabilities.paypal },
  }
  api.getStay.mockResolvedValue(stay)
  api.getAvailability.mockResolvedValue(availability)
  api.quoteStay.mockResolvedValue(quote)
  api.createStayBooking.mockResolvedValue({ booking, paymentLink: null })
  api.getStayBooking.mockResolvedValue(booking)
})

describe('StayCheckoutPage', () => {
  it('links back to the property and keeps both progress label variants', async () => {
    render(
      <MemoryRouter initialEntries={['/stays/test-stay/book?checkIn=2026-12-20&checkOut=2026-12-22&adults=2&children=0&rooms=1']}>
        <Routes>
          <Route path="/stays/:slug/book" element={<StayCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Enter your details' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Test Stay' })).toHaveAttribute(
      'href',
      '/stays/test-stay',
    )
    expect(screen.getAllByText('Your selection').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Selection').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Confirm your reservation').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Payment').length).toBeGreaterThan(0)

    const summaryCard = screen
      .getAllByText('Your stay')
      .map((node) => node.closest('section'))
      .find((section) => section?.querySelector('.lucide-wifi'))
    expect(summaryCard).toBeTruthy()
    expect(summaryCard?.querySelector('.lucide-snowflake')).toBeTruthy()
    expect(summaryCard?.querySelector('.lucide-cooking-pot')).toBeTruthy()
    expect(summaryCard?.querySelector('.lucide-tv')).toBeTruthy()
    expect(summaryCard?.querySelector('.lucide-check')).toBeNull()
  })

  it('shows the selected room first and reveals other rooms only when changing', async () => {
    api.getAvailability.mockResolvedValue({
      ...availability,
      rooms: [
        availability.rooms[0],
        {
          id: 'room-2',
          name: 'Master Private Room',
          kind: 'Private Room',
          adults: 3,
          children: 0,
          available: true,
          ratePlans: [{
            ratePlanId: 'plan-2',
            ratePlanName: 'Deluxe rate',
            available: true,
            amount: 300,
          }],
        },
      ],
    })

    render(
      <MemoryRouter initialEntries={['/stays/test-stay/book?checkIn=2026-12-20&checkOut=2026-12-22&adults=2&children=0&rooms=1']}>
        <Routes>
          <Route path="/stays/:slug/book" element={<StayCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Selected room')).toBeInTheDocument()
    expect(screen.getAllByText('Standard Room').length).toBeGreaterThan(0)
    expect(screen.queryByText('Master Private Room')).not.toBeInTheDocument()
    const changeButton = screen.getByRole('button', { name: 'Change room or rate' })
    expect(changeButton).toHaveAttribute('aria-expanded', 'false')
    expect(changeButton).toHaveAttribute('aria-controls', 'checkout-room-picker')

    fireEvent.click(changeButton)
    expect(await screen.findByText('Master Private Room')).toBeInTheDocument()
    expect(document.getElementById('checkout-room-picker')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Deluxe rate/ }))

    await waitFor(() => {
      expect(api.quoteStay).toHaveBeenLastCalledWith(expect.objectContaining({
        roomId: 'room-2',
        ratePlanId: 'plan-2',
      }))
    })
    expect(screen.getAllByText('Master Private Room').length).toBeGreaterThan(0)
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Deluxe rate/ })).not.toBeInTheDocument()
    })
  })

  it('shows the total prominently beside the next-step action', async () => {
    render(
      <MemoryRouter initialEntries={['/stays/test-stay/book?checkIn=2026-12-20&checkOut=2026-12-22&adults=2&children=0&rooms=1']}>
        <Routes>
          <Route path="/stays/:slug/book" element={<StayCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Enter your details' })).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByTestId('checkout-total')).toHaveTextContent('Total price')
      expect(screen.getByTestId('checkout-total')).toHaveTextContent('$200.00')
    })
    expect(screen.getByRole('button', { name: /Next: Final details/ })).toBeEnabled()
  })

  it('lets the guest edit dates and guests and refreshes availability and quote', async () => {
    const today = new Date()
    const iso = (date: Date) => format(date, 'yyyy-MM-dd')
    const initialCheckIn = iso(addDays(today, 2))
    const initialCheckOut = iso(addDays(today, 4))
    const editedCheckIn = addDays(today, 5)
    const editedCheckOut = addDays(today, 7)
    const editedCheckInIso = iso(editedCheckIn)
    const editedCheckOutIso = iso(editedCheckOut)

    render(
      <MemoryRouter initialEntries={[`/stays/test-stay/book?checkIn=${initialCheckIn}&checkOut=${initialCheckOut}&adults=2&children=0&rooms=1`]}>
        <Routes>
          <Route path="/stays/:slug/book" element={<StayCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Enter your details' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: /Next: Final details/ })).toBeEnabled())
    expect(screen.getByRole('button', { name: 'Edit dates & guests' })).toBeInTheDocument()

    api.getAvailability.mockClear()
    api.quoteStay.mockClear()

    // Edit dates through the calendar.
    fireEvent.click(screen.getByRole('button', { name: 'Select dates' }))
    fireEvent.click(document.querySelector<HTMLButtonElement>(`[data-day="${editedCheckInIso}"] button`)!)
    fireEvent.click(document.querySelector<HTMLButtonElement>(`[data-day="${editedCheckOutIso}"] button`)!)

    await waitFor(() => {
      expect(api.getAvailability).toHaveBeenLastCalledWith(
        'test-stay',
        expect.objectContaining({ checkIn: editedCheckInIso, checkOut: editedCheckOutIso }),
      )
    }, { timeout: 2000 })
    await waitFor(() => {
      expect(api.quoteStay).toHaveBeenLastCalledWith(expect.objectContaining({
        checkIn: editedCheckInIso,
        checkOut: editedCheckOutIso,
      }))
    }, { timeout: 2000 })
    expect(screen.getByRole('button', { name: 'Select dates' })).toHaveTextContent(
      `${format(editedCheckIn, 'EEE, MMM d')} — ${format(editedCheckOut, 'EEE, MMM d')}`,
    )

    // Edit guests through the guest picker.
    fireEvent.click(screen.getByRole('button', { name: 'Rooms & guests' }))
    fireEvent.click(screen.getByRole('button', { name: 'Increase Adults' }))
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))

    await waitFor(() => {
      expect(api.getAvailability).toHaveBeenLastCalledWith(
        'test-stay',
        expect.objectContaining({ adults: 3, rooms: 1 }),
      )
    }, { timeout: 2000 })
    await waitFor(() => {
      expect(api.quoteStay).toHaveBeenLastCalledWith(expect.objectContaining({ adults: 3 }))
    }, { timeout: 2000 })
    expect(screen.getAllByText(/3 guests/).length).toBeGreaterThan(0)

    fireEvent.change(screen.getByLabelText('First name *'), { target: { value: 'Test' } })
    fireEvent.change(screen.getByLabelText('Last name *'), { target: { value: 'Guest' } })
    fireEvent.change(screen.getByLabelText('Email address *'), { target: { value: 'guest@example.com' } })
    const next = screen.getByRole('button', { name: /Next: Final details/ })
    await waitFor(() => expect(next).toBeEnabled(), { timeout: 2000 })
    fireEvent.click(next)

    await waitFor(() => expect(api.createStayBooking).toHaveBeenCalledWith(expect.objectContaining({
      checkIn: editedCheckInIso,
      checkOut: editedCheckOutIso,
      adults: 3,
      rooms: 1,
      roomId: 'room-1',
      ratePlanId: 'plan-1',
    })))
  })

  it('moves from guest details to the payment step and creates the hold', async () => {
    render(
      <MemoryRouter initialEntries={['/stays/test-stay/book?checkIn=2026-12-20&checkOut=2026-12-22&adults=2&children=0&rooms=1']}>
        <Routes>
          <Route path="/stays/:slug/book" element={<StayCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Enter your details' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('First name *'), { target: { value: 'Test' } })
    fireEvent.change(screen.getByLabelText('Last name *'), { target: { value: 'Guest' } })
    fireEvent.change(screen.getByLabelText('Email address *'), { target: { value: 'guest@example.com' } })
    fireEvent.change(screen.getByLabelText('Telephone (mobile preferred)'), { target: { value: '+233200000000' } })
    const next = screen.getByRole('button', { name: /Next: Final details/ })
    await waitFor(() => expect(next).toBeEnabled())
    fireEvent.click(next)

    await waitFor(() => expect(api.createStayBooking).toHaveBeenCalledTimes(1))
    expect(api.createStayBooking).toHaveBeenCalledWith(expect.objectContaining({
      guestFirstName: 'Test',
      guestLastName: 'Guest',
      guestEmail: 'guest@example.com',
      guestPhone: '+233200000000',
      paymentTiming: 'now',
    }))

    expect(await screen.findByText('PAYMENT PANEL')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Confirm your reservation' })).toBeInTheDocument()
  })

  it('accepts international phone numbers and submits canonical E.164', async () => {
    render(
      <MemoryRouter initialEntries={['/stays/test-stay/book?checkIn=2026-12-20&checkOut=2026-12-22&adults=2&children=0&rooms=1']}>
        <Routes>
          <Route path="/stays/:slug/book" element={<StayCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Enter your details' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('First name *'), { target: { value: 'Test' } })
    fireEvent.change(screen.getByLabelText('Last name *'), { target: { value: 'Guest' } })
    fireEvent.change(screen.getByLabelText('Email address *'), { target: { value: 'guest@example.com' } })
    fireEvent.click(screen.getByRole('combobox', { name: 'Country calling code' }))
    fireEvent.click(screen.getByRole('option', { name: 'United Kingdom (+44)' }))
    fireEvent.change(screen.getByLabelText('Telephone (mobile preferred)'), {
      target: { value: '20 7946 0958' },
    })

    const next = screen.getByRole('button', { name: /Next: Final details/ })
    await waitFor(() => expect(next).toBeEnabled())
    fireEvent.click(next)

    await waitFor(() => expect(api.createStayBooking).toHaveBeenCalledTimes(1))
    expect(api.createStayBooking).toHaveBeenCalledWith(expect.objectContaining({
      guestPhone: '+442079460958',
    }))
  })

  it('shows an inline error and blocks submit for an invalid phone number', async () => {
    render(
      <MemoryRouter initialEntries={['/stays/test-stay/book?checkIn=2026-12-20&checkOut=2026-12-22&adults=2&children=0&rooms=1']}>
        <Routes>
          <Route path="/stays/:slug/book" element={<StayCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Enter your details' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('First name *'), { target: { value: 'Test' } })
    fireEvent.change(screen.getByLabelText('Last name *'), { target: { value: 'Guest' } })
    fireEvent.change(screen.getByLabelText('Email address *'), { target: { value: 'guest@example.com' } })
    fireEvent.change(screen.getByLabelText('Telephone (mobile preferred)'), {
      target: { value: '123' },
    })

    const next = screen.getByRole('button', { name: /Next: Final details/ })
    await waitFor(() => expect(next).toBeEnabled())
    fireEvent.click(next)

    expect(await screen.findByRole('alert')).toHaveTextContent(/valid phone number/i)
    expect(api.createStayBooking).not.toHaveBeenCalled()
  })

  it('blocks Pay now when only live-mode payment options are configured', async () => {
    capabilityState.data = {
      stripe: { available: true, mode: 'live', publishableKey: 'pk_live_stays' },
      paypal: { available: true, reason: null, currencies: ['USD'], mode: 'live' },
    }
    render(
      <MemoryRouter initialEntries={['/stays/test-stay/book?checkIn=2026-12-20&checkOut=2026-12-22&adults=2&children=0&rooms=1']}>
        <Routes>
          <Route path="/stays/:slug/book" element={<StayCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Enter your details' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('checkout-total')).toHaveTextContent('$200.00'))
    expect(screen.getByText(/test-mode online payments are unavailable/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Card (Stripe)' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'PayPal' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('First name *'), { target: { value: 'Test' } })
    fireEvent.change(screen.getByLabelText('Last name *'), { target: { value: 'Guest' } })
    fireEvent.change(screen.getByLabelText('Email address *'), { target: { value: 'guest@example.com' } })
    const next = screen.getByRole('button', { name: /Next: Final details/ })
    await waitFor(() => expect(next).toBeEnabled())
    fireEvent.click(next)

    await waitFor(() =>
      expect(api.toastError).toHaveBeenCalledWith(expect.stringMatching(/test-mode payments/i)),
    )
    expect(api.createStayBooking).not.toHaveBeenCalled()
  })

  it('resumes an existing reservation and uses its dates on the payment step', async () => {
    render(
      <MemoryRouter initialEntries={['/stays/test-stay/book?bookingId=booking-1']}>
        <Routes>
          <Route path="/stays/:slug/book" element={<StayCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Confirm your reservation' })).toBeInTheDocument()
    expect(api.getStayBooking).toHaveBeenCalledWith('booking-1')
    expect(screen.getByText('Sun, 20 Dec 2026')).toBeInTheDocument()
    expect(screen.getByText('Tue, 22 Dec 2026')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Change room or rate' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit dates & guests' })).not.toBeInTheDocument()
    expect(await screen.findByText('PAYMENT PANEL')).toBeInTheDocument()
  })
})
