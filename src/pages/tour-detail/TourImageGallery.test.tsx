import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import TourImageGallery, { buildMobileShelf } from './TourImageGallery'

const IMAGES = Array.from(
  { length: 5 },
  (_, i) => `https://res.cloudinary.com/demo/image/upload/v1/tour/photo-${i}.jpg`,
)

/** jsdom has no layout: give every element a deterministic box and ResizeObserver. */
beforeEach(() => {
  // A faithful double: a real ResizeObserver delivers an initial observation as
  // soon as `observe()` is called, which is what triggers the first measurement.
  class ResizeObserverStub {
    private callback: ResizeObserverCallback
    constructor(callback: ResizeObserverCallback) {
      this.callback = callback
    }
    observe(target: Element) {
      this.callback(
        [{ target } as unknown as ResizeObserverEntry],
        this as unknown as ResizeObserver,
      )
    }
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width: 300,
    height: 200,
    top: 0,
    left: 0,
    right: 300,
    bottom: 200,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function tileCount() {
  return screen.queryAllByTestId(/^tour-gallery-tile-\d+$/).length
}

describe('TourImageGallery — desktop mosaic', () => {
  it('lays out a large hero tile on the left with the next photos stacked on the right', async () => {
    const { container } = render(<TourImageGallery images={IMAGES} title="Accra City Tour" />)

    await waitFor(() => expect(tileCount()).toBe(4))

    const columns = Array.from(container.querySelectorAll<HTMLElement>('.tour-gallery-mosaic-column'))
    expect(columns).toHaveLength(2)
    // hero tile carries the cover photo and ~2/3 of the width
    expect(columns[0].style.flexBasis).toBe('68%')
    expect(columns[0].querySelectorAll('.tour-gallery-tile')).toHaveLength(1)
    // right column takes the remainder and stacks three tiles
    expect(columns[1].style.flexGrow).toBe('1')
    expect(columns[1].style.flexBasis).toBe('0%')
    expect(columns[1].querySelectorAll('.tour-gallery-tile')).toHaveLength(3)
  })

  it('crops each tile at the CDN to the exact box it renders in', async () => {
    render(<TourImageGallery images={IMAGES} title="Accra City Tour" />)

    await waitFor(() => expect(tileCount()).toBe(4))

    const img = screen.getByTestId('tour-gallery-tile-0').querySelector('img')!
    // 1x box is 300×200 → the browser never crops or upscales anything
    expect(img.getAttribute('src')).toContain('c_fill,g_auto,w_600,h_400,q_auto:good,f_auto')
    expect(img.getAttribute('srcset')).toContain('c_fill,g_auto,w_300,h_200,q_auto:good,f_auto')
    expect(img.getAttribute('srcset')).toContain('c_fill,g_auto,w_600,h_400,q_auto:good,f_auto')
  })

  it('snaps the tile crop height to a stable bucket so sub-bucket resizes keep the same CDN URL', async () => {
    // 203px is inside the 200px bucket: the crop must stay h_400 (a 200px box),
    // not re-download at h_406 every time the booking card settles by a pixel.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 300,
      height: 203,
      top: 0,
      left: 0,
      right: 300,
      bottom: 203,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect)

    render(<TourImageGallery images={IMAGES} title="Accra City Tour" />)

    await waitFor(() => expect(tileCount()).toBe(4))

    const img = screen.getByTestId('tour-gallery-tile-0').querySelector('img')!
    expect(img.getAttribute('src')).toContain('c_fill,g_auto,w_600,h_400,q_auto:good,f_auto')
    expect(img.getAttribute('height')).toBe('200')
  })

  it('opens the lightbox on the tile that was clicked', async () => {
    render(<TourImageGallery images={IMAGES} title="Accra City Tour" />)
    await waitFor(() => expect(tileCount()).toBe(4))

    fireEvent.click(screen.getByTestId('tour-gallery-tile-2'))

    expect(await screen.findByText('3 / 5')).toBeTruthy()
  })

  it('opens the album modal from "Show all photos", then the lightbox on a photo', async () => {
    const { container } = render(<TourImageGallery images={IMAGES} title="Accra City Tour" />)
    await waitFor(() => expect(tileCount()).toBe(4))

    fireEvent.click(container.querySelector('.tour-gallery-show-all')!)

    // The TripAdvisor-style album modal opens first (not the lightbox).
    const modal = await screen.findByRole('dialog')
    expect(modal.className).toContain('pgm')
    expect(document.querySelector('.gallery-dialog')).toBeNull()

    // Clicking a photo there opens the lightbox scoped to the album.
    fireEvent.click(screen.getByTestId('pgm-photo-0'))
    expect(await screen.findByText('1 / 5')).toBeTruthy()
  })

  it('renders the round arrow-only back button and fires onBack', () => {
    const onBack = vi.fn()
    render(<TourImageGallery images={IMAGES} title="Accra City Tour" onBack={onBack} />)

    const back = screen.getByLabelText(/go back/i)
    expect(back.className).toContain('tour-gallery-back')
    // Round white icon button: an SVG arrow, no label text.
    expect(back.textContent).toBe('')
    expect(back.querySelector('svg')).toBeTruthy()

    fireEvent.click(back)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('retires the gallery back button when hideBack is set', () => {
    render(<TourImageGallery images={IMAGES} title="Accra City Tour" onBack={vi.fn()} hideBack />)

    expect(screen.queryByLabelText(/go back/i)).toBeNull()
  })

  it('degrades to a single full-width tile for a one-photo tour', async () => {
    const { container } = render(<TourImageGallery images={IMAGES.slice(0, 1)} title="Solo" />)

    await waitFor(() => expect(tileCount()).toBe(1))

    const columns = Array.from(container.querySelectorAll<HTMLElement>('.tour-gallery-mosaic-column'))
    expect(columns).toHaveLength(1)
    expect(columns[0].style.flexBasis).toBe('100%')
    // One photo has nothing more to show, so the desktop "View all" pill is gone.
    expect(container.querySelector('.tour-gallery-show-all')).toBeNull()
    // The phone frame has no neighbour to peek at; its single page fills it.
    expect(screen.getByTestId('tour-gallery-mobile').className).toContain(
      'tour-gallery-mobile--single',
    )
    expect(screen.getByTestId('tour-gallery-mobile-tile-0')).toBeTruthy()
  })

  it('splits a two-photo gallery into equal halves without overflowing the gap', async () => {
    const { container } = render(<TourImageGallery images={IMAGES.slice(0, 2)} title="Duo" />)

    await waitFor(() => expect(tileCount()).toBe(2))

    const columns = Array.from(container.querySelectorAll<HTMLElement>('.tour-gallery-mosaic-column'))
    expect(columns).toHaveLength(2)
    for (const column of columns) {
      // Shared free space means the 4px gap is absorbed inside the gallery.
      expect(column.style.flexGrow).toBe('1')
      expect(column.style.flexBasis).toBe('0%')
    }
    // Phones show the primary photo and the second as a full shelf tile.
    expect(screen.getByTestId('tour-gallery-mobile-tile-0')).toBeTruthy()
    expect(screen.getByTestId('tour-gallery-mobile-tile-1')).toBeTruthy()
    expect(screen.getByTestId('tour-gallery-mobile').className).not.toContain(
      'tour-gallery-mobile--single',
    )
  })

  it('uses a free-scroll shelf with no pagination dots or page frames', () => {
    const { container } = render(<TourImageGallery images={IMAGES} title="Accra City Tour" />)

    expect(container.querySelectorAll('.tour-gallery-page')).toHaveLength(0)
    expect(container.querySelectorAll('.tour-gallery-dot')).toHaveLength(0)
    expect(container.querySelectorAll('.tour-gallery-pagination')).toHaveLength(0)
  })

  it('shows five photos and See All for a larger gallery', () => {
    const many = Array.from(
      { length: 32 },
      (_, i) => `https://res.cloudinary.com/demo/image/upload/v1/tour/many-${i}.jpg`,
    )
    const { container } = render(<TourImageGallery images={many} title="Large Gallery" />)

    expect(container.querySelectorAll('.tour-gallery-mobile-tile')).toHaveLength(5)
    expect(container.querySelectorAll('.tour-gallery-mobile-see-all')).toHaveLength(1)
  })

  it('warms only a small desktop sample of viewer photos on load', async () => {
    // Run the idle callback immediately, and record what the prefetcher requests.
    // Only indices 1..3 are warmed (photo 0 is the gallery hero) — the old
    // code prefetched every photo at full viewer width, which wrecked mobile.
    class ImageStub {
      decoding = ''
      sizes = ''
      src = ''
      srcset = ''
      constructor() {
        created.push(this)
      }
    }
    const created: ImageStub[] = []
    vi.stubGlobal('Image', ImageStub)
    vi.stubGlobal('requestIdleCallback', (cb: IdleRequestCallback) => {
      cb({ didTimeout: false, timeRemaining: () => 50 } as IdleDeadline)
      return 1
    })
    vi.stubGlobal('cancelIdleCallback', () => {})

    render(<TourImageGallery images={IMAGES} title="Accra City Tour" />)

    await waitFor(() => expect(created).toHaveLength(3))
    // Same URL the viewer requests: uncropped (c_limit) with the viewer's srcset.
    for (const img of created) {
      expect(img.src).toContain('c_limit')
      expect(img.srcset).toContain('c_limit')
      expect(img.sizes).toBe('100vw')
    }
  })
})

describe('buildMobileShelf', () => {
  it('shows primary + stacked pair + two full tiles + see-all for 8 photos', () => {
    expect(buildMobileShelf(8)).toEqual({
      primary: 0,
      stack: [1, 2],
      full: [3, 4],
      showSeeAll: true,
    })
  })

  it('shows every photo but no see-all for exactly five photos', () => {
    expect(buildMobileShelf(5)).toEqual({
      primary: 0,
      stack: [1, 2],
      full: [3, 4],
      showSeeAll: false,
    })
  })

  it('stops at the available photos and only adds see-all when photos remain', () => {
    expect(buildMobileShelf(0)).toEqual({ primary: null, stack: [], full: [], showSeeAll: false })
    expect(buildMobileShelf(1)).toEqual({ primary: 0, stack: [], full: [], showSeeAll: false })
    expect(buildMobileShelf(2)).toEqual({ primary: 0, stack: [], full: [1], showSeeAll: false })
    expect(buildMobileShelf(3)).toEqual({ primary: 0, stack: [1, 2], full: [], showSeeAll: false })
    expect(buildMobileShelf(4)).toEqual({ primary: 0, stack: [1, 2], full: [3], showSeeAll: false })
  })
})

describe('TourImageGallery — mobile pages', () => {
  const EIGHT = Array.from(
    { length: 8 },
    (_, i) => `https://res.cloudinary.com/demo/image/upload/v1/tour/p-${i}.jpg`,
  )

  it('lays out the primary photo, stacked pair, two full tiles and See All', () => {
    render(<TourImageGallery images={EIGHT} title="Eight Photos" />)

    const shelf = screen.getByTestId('tour-gallery-mobile')
    expect(shelf.querySelectorAll('.tour-gallery-mobile-primary')).toHaveLength(1)
    expect(shelf.querySelectorAll('.tour-gallery-mobile-stack > .tour-gallery-mobile-tile')).toHaveLength(2)
    expect(shelf.querySelectorAll('.tour-gallery-mobile-full')).toHaveLength(2)
    expect(shelf.querySelectorAll('.tour-gallery-mobile-see-all')).toHaveLength(1)
    expect(screen.getByTestId('tour-gallery-mobile-see-all').textContent).toContain('View all 8 images')
    expect(screen.getByTestId('tour-gallery-mobile-see-all').textContent).toContain('Open gallery')
  })

  it('keeps the first five photos in shelf order', () => {
    render(<TourImageGallery images={EIGHT} title="Eight Photos" />)

    const indexes = screen
      .getAllByTestId(/^tour-gallery-mobile-tile-/)
      .map((el) => el.getAttribute('data-testid'))
    expect(indexes).toEqual([
      'tour-gallery-mobile-tile-0',
      'tour-gallery-mobile-tile-1',
      'tour-gallery-mobile-tile-2',
      'tour-gallery-mobile-tile-3',
      'tour-gallery-mobile-tile-4',
    ])
  })

  it('uses a free-scroll shelf region with no snap pages or dots', () => {
    const { container } = render(<TourImageGallery images={EIGHT} title="Eight Photos" />)

    const scroller = container.querySelector('.tour-gallery-mobile-scroller')!
    expect(scroller).toBeTruthy()
    expect(scroller.getAttribute('role')).toBe('region')
    expect(scroller.querySelectorAll('.tour-gallery-page')).toHaveLength(0)
    expect(scroller.querySelectorAll('.tour-gallery-dot')).toHaveLength(0)
  })

  it('opens the album modal from the See All tile, then the lightbox on a photo', async () => {
    render(<TourImageGallery images={EIGHT} title="Eight Photos" />)

    fireEvent.click(screen.getByTestId('tour-gallery-mobile-see-all'))

    const modal = await screen.findByRole('dialog')
    expect(modal.className).toContain('pgm')

    fireEvent.click(screen.getByTestId('pgm-photo-2'))
    expect(await screen.findByText('3 / 8')).toBeTruthy()
  })

  it('opens the album modal from the View all pill, then the lightbox on a photo', async () => {
    const many = Array.from(
      { length: 12 },
      (_, i) => `https://res.cloudinary.com/demo/image/upload/v1/tour/many-${i}.jpg`,
    )
    const { container } = render(<TourImageGallery images={many} title="Large Gallery" />)

    const viewAll = container.querySelector<HTMLButtonElement>('.tour-gallery-show-all')!
    expect(viewAll.getAttribute('aria-label')).toBe('View all 12 photos')
    fireEvent.click(viewAll)

    const modal = await screen.findByRole('dialog')
    expect(modal.className).toContain('pgm')
    expect(document.querySelector('.gallery-dialog')).toBeNull()

    fireEvent.click(screen.getByTestId('pgm-photo-0'))
    expect(await screen.findByText('1 / 12')).toBeTruthy()
  })

  it('offers the compact View all label alongside the desktop label', () => {
    const { container } = render(<TourImageGallery images={IMAGES} title="Accra City Tour" />)

    expect(container.querySelector('.tour-gallery-show-all-desktop')?.textContent).toBe(
      'View all 5 photos',
    )
    expect(container.querySelector('.tour-gallery-show-all-mobile')?.textContent).toBe('View all')
  })

  it('wires the save and share overlays to their handlers', () => {
    const onToggleSave = vi.fn()
    const onShare = vi.fn()

    render(
      <TourImageGallery
        images={IMAGES}
        title="Accra City Tour"
        isSaved
        onToggleSave={onToggleSave}
        onShare={onShare}
      />,
    )

    const save = screen.getByLabelText(/remove from wishlist/i)
    // The saved state is visible, not just internal.
    expect(save.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(save)
    expect(onToggleSave).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByLabelText(/^share$/i))
    expect(onShare).toHaveBeenCalledTimes(1)
  })

  it('renders no save/share controls when the page does not pass them', () => {
    const { container } = render(<TourImageGallery images={IMAGES} title="Accra City Tour" />)

    expect(container.querySelector('.tour-gallery-mobile-actions')).toBeNull()
  })
})
