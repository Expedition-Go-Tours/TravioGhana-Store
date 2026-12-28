import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import PhotoGalleryModal from './PhotoGalleryModal'

const OPERATOR = [
  'https://res.cloudinary.com/demo/image/upload/v1/tour/op-0.jpg',
  'https://res.cloudinary.com/demo/image/upload/v1/tour/op-1.jpg',
  'https://res.cloudinary.com/demo/image/upload/v1/tour/op-2.jpg',
]
const TRAVELLER = [
  'https://res.cloudinary.com/demo/image/upload/v1/tour/tr-0.jpg',
  'https://res.cloudinary.com/demo/image/upload/v1/tour/tr-1.jpg',
]

function renderModal(props: Partial<Parameters<typeof PhotoGalleryModal>[0]> = {}) {
  const onOpenChange = vi.fn()
  const utils = render(
    <PhotoGalleryModal
      open
      onOpenChange={onOpenChange}
      title="Batik and Tie Dye Making Classes in Accra"
      rating={5}
      reviewCount={3}
      operatorPhotos={OPERATOR}
      travellerPhotos={TRAVELLER}
      videos={[{ thumbnail: OPERATOR[0], onPlay: vi.fn() }]}
      {...props}
    />,
  )
  return { onOpenChange, ...utils }
}

afterEach(cleanup)

describe('PhotoGalleryModal — TripAdvisor album modal', () => {
  it('renders nothing while closed', () => {
    const { container } = renderModal({ open: false })
    expect(container.firstChild).toBeNull()
    expect(document.querySelector('.pgm')).toBeNull()
  })

  it('portals to <body> and shows the titled header with our star rating', () => {
    renderModal()

    const dialog = document.querySelector('.pgm')!
    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute('role')).toBe('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    // Desktop header: title, system StarRating (green stars) and review count.
    expect(screen.getByText('Batik and Tie Dye Making Classes in Accra')).toBeTruthy()
    expect(screen.getByRole('img', { name: '5 out of 5 stars' })).toBeTruthy()
    expect(screen.getByText('(3)')).toBeTruthy()
  })

  it('shows the mobile back link with the entity title', () => {
    renderModal()
    expect(screen.getByText('Back to Batik and Tie Dye Making Classes in Accra')).toBeTruthy()
  })

  it('renders one category per non-empty photo group and hides empty ones', () => {
    renderModal({
      travellerPhotos: [],
      videos: undefined,
    })

    expect(screen.getByTestId('pgm-cat-all')).toBeTruthy()
    expect(screen.getByTestId('pgm-cat-operator')).toBeTruthy()
    expect(screen.queryByTestId('pgm-cat-traveller')).toBeNull()
    expect(screen.queryByTestId('pgm-cat-videos')).toBeNull()
  })

  it('lists every category when all photo groups are present', () => {
    renderModal()
    for (const key of ['all', 'operator', 'traveller', 'videos']) {
      expect(screen.getByTestId(`pgm-cat-${key}`)).toBeTruthy()
    }
    // "All photos" (default): operator + traveller photos + the video tile.
    expect(document.querySelectorAll('[data-testid^="pgm-photo-"]')).toHaveLength(5)
    expect(document.querySelectorAll('[data-testid^="pgm-video-"]')).toHaveLength(1)
  })

  it('switches the grid when a category is selected', () => {
    renderModal()

    fireEvent.click(screen.getByTestId('pgm-cat-traveller'))
    expect(document.querySelectorAll('[data-testid^="pgm-photo-"]')).toHaveLength(2)
    expect(document.querySelectorAll('[data-testid^="pgm-video-"]')).toHaveLength(0)

    fireEvent.click(screen.getByTestId('pgm-cat-videos'))
    expect(document.querySelectorAll('[data-testid^="pgm-photo-"]')).toHaveLength(0)
    expect(document.querySelectorAll('[data-testid^="pgm-video-"]')).toHaveLength(1)
  })

  it('opens the lightbox on the clicked photo, scoped to the active category', async () => {
    renderModal()

    fireEvent.click(screen.getByTestId('pgm-cat-operator'))
    fireEvent.click(screen.getByTestId('pgm-photo-1'))

    // Operator category: 3 photos, opened at the second one.
    expect(await screen.findByText('2 / 3')).toBeTruthy()
  })

  it('fires the video play handler instead of the lightbox', () => {
    const onPlay = vi.fn()
    renderModal({ videos: [{ thumbnail: OPERATOR[0], onPlay }], travellerPhotos: [] })

    fireEvent.click(screen.getByTestId('pgm-video-0'))
    expect(onPlay).toHaveBeenCalledTimes(1)
    expect(document.querySelector('.gallery-dialog')).toBeNull()
  })

  it('closes on the CTA after firing its handler', () => {
    const onClick = vi.fn()
    const { onOpenChange } = renderModal({
      cta: { label: 'Check Availability', onClick },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Check Availability' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('closes from the close button, the back link and the overlay', () => {
    const { onOpenChange } = renderModal()

    fireEvent.click(screen.getByRole('button', { name: /close gallery/i }))
    fireEvent.click(screen.getByRole('button', { name: /back to/i }))
    fireEvent.click(document.querySelector('.pgm-overlay')!)
    expect(onOpenChange).toHaveBeenCalledTimes(3)
  })

  it('closes on Escape but leaves Escape to the lightbox while it is open', async () => {
    const { onOpenChange } = renderModal({ travellerPhotos: [], videos: undefined })

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onOpenChange).toHaveBeenCalledWith(false)

    onOpenChange.mockClear()
    fireEvent.click(screen.getByTestId('pgm-photo-0'))
    await waitFor(() => expect(document.querySelector('.gallery-dialog')).not.toBeNull())
    fireEvent.keyDown(window, { key: 'Escape' })
    // The lightbox swallowed the Escape; the album modal stays open.
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('swallows horizontal trackpad wheel events so the page cannot swipe', () => {
    renderModal({ travellerPhotos: [], videos: undefined })
    const dialog = document.querySelector('.pgm')!
    const event = new WheelEvent('wheel', { deltaX: 90, deltaY: 0, bubbles: true, cancelable: true })
    dialog.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)

    const vertical = new WheelEvent('wheel', { deltaX: 0, deltaY: 90, bubbles: true, cancelable: true })
    dialog.dispatchEvent(vertical)
    expect(vertical.defaultPrevented).toBe(false)
  })

  it('renders the save heart only when a toggle is wired', () => {
    const { rerender } = renderModal({ onToggleSave: undefined, travellerPhotos: [], videos: undefined })
    expect(screen.queryByRole('button', { name: /wishlist/i })).toBeNull()

    rerender(
      <PhotoGalleryModal
        open
        onOpenChange={vi.fn()}
        title="Batik and Tie Dye Making Classes in Accra"
        operatorPhotos={OPERATOR}
        onToggleSave={vi.fn()}
        isSaved
      />,
    )
    expect(screen.getByRole('button', { name: /remove from wishlist/i })).toBeTruthy()
  })
})
