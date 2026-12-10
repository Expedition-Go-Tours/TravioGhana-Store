import { useState, useCallback, useRef, useEffect } from 'react'
import { transformImage, getSrcSet } from '@/lib/image'

interface OptimizedImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string | null | undefined
  width?: number
  height?: number
  alt?: string
  loading?: 'lazy' | 'eager'
  className?: string
  style?: React.CSSProperties
  fit?: 'crop' | 'fill' | 'scale'
  /** Raw Cloudinary crop mode escape hatch, e.g. `limit` to never upscale. */
  crop?: string
  /** Crop gravity, used with `fit="fill"` to crop around the subject/face. */
  gravity?: 'auto' | 'face' | 'center' | 'north' | 'south' | 'east' | 'west'
  /** Override the responsive `sizes` descriptor (e.g. an exact tile width). */
  sizes?: string
  /** Mark as above-the-fold / LCP image: loading="eager" + fetchpriority="high". */
  priority?: boolean
  /** Show a tiny blurred LQIP while the full image loads. Off by default — the
   *  extra request isn't worth it for the many below-fold carousel images. */
  lqip?: boolean
}

/**
 * Responsive srcSet widths for a given base width.
 * Two widths (1x/2x) cover the common DPRs without multiplying Cloudinary
 * transform variants (each unique width is an on-the-fly transform). Callers
 * pass the 1x display box.
 */
function buildBreakpoints(width: number): number[] {
  return [width, width * 2]
}

/**
 * Map a CSS pixel width to a viewport-based `sizes` descriptor.
 * Most images in this app render at ~50vw on desktop and 100vw on mobile.
 * The 768px breakpoint mirrors the app's `md` Tailwind breakpoint.
 */
function widthToSizes(width: number): string {
  if (width <= 400) return '(max-width: 768px) 100vw, 50vw'
  if (width <= 800) return '(max-width: 768px) 100vw, 50vw'
  return '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
}

export default function OptimizedImage({
  src,
  width,
  height,
  alt = '',
  loading = 'lazy',
  className = '',
  style,
  fit,
  crop,
  gravity,
  sizes: sizesProp,
  priority = false,
  lqip = false,
  onLoad,
  onError,
  ...imgProps
}: OptimizedImageProps) {
  const [loaded, setLoaded] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)

  // If the image is already in the browser's in-memory cache (e.g. service
  // worker CacheFirst hit), the `load` event fires synchronously during
  // commit — before the `optimized-img-loading` class can be applied.
  // Detect that case and skip the fade-in entirely.
  useEffect(() => {
    if (loaded) return
    const el = imgRef.current
    if (el?.complete && el.naturalWidth > 0) {
      setLoaded(true)
    }
  }, [loaded])

  const handleLoad = useCallback<React.ReactEventHandler<HTMLImageElement>>(
    (e) => {
      setLoaded(true)
      onLoad?.(e)
    },
    [onLoad],
  )

  const handleError = useCallback<React.ReactEventHandler<HTMLImageElement>>(
    (e) => {
      setLoaded(true) // stop the loading state even on error
      onError?.(e)
    },
    [onError],
  )

  const effectiveLoading = priority ? 'eager' : loading
  const fetchPriority = priority ? 'high' : undefined

  // Hosts whose URLs can be resized through params (Cloudinary transforms,
  // Unsplash/Wikimedia URL rewrites, and Booking.com CDN size folders).
  const isBooking = Boolean(src?.includes('bstatic.com'))
  const canTransform =
    isBooking ||
    src?.includes('cloudinary') ||
    src?.includes('images.unsplash.com') ||
    (src?.includes('commons.wikimedia.org') && src?.includes('Special:FilePath'))

  // --- Non-optimized paths (transform-incapable and Google hosts) ---
  if (!src || (!canTransform && !src.includes('googleusercontent'))) {
    return (
      <img
        ref={imgRef}
        src={src ?? undefined}
        alt={alt}
        width={width}
        height={height}
        loading={effectiveLoading}
        decoding="async"
        fetchPriority={fetchPriority}
        className={`optimized-img${loaded ? '' : ' optimized-img-loading'} ${className}`}
        style={style}
        onLoad={handleLoad}
        onError={handleError}
        {...imgProps}
      />
    )
  }

  if (src.includes('googleusercontent')) {
    return (
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={effectiveLoading}
        decoding="async"
        fetchPriority={fetchPriority}
        className={`optimized-img${loaded ? '' : ' optimized-img-loading'} ${className}`}
        style={style}
        onLoad={handleLoad}
        onError={handleError}
        {...imgProps}
      />
    )
  }

  // --- Transform-optimized path (Cloudinary / Unsplash / Wikimedia) ---
  const transformOpts = {
    width: width ? width * 2 : undefined,
    height: height ? height * 2 : undefined,
    quality: 'auto:good' as const,
    format: 'auto' as const,
    ...(crop ? { crop } : {}),
    ...(width && fit ? { fit } : {}),
    ...(gravity ? { gravity } : {}),
  }

  const srcSetWidths = isBooking
    ? [300, 500, 1024]
    : width
      ? buildBreakpoints(width)
      : undefined
  const transformed = transformImage(src, transformOpts)
  const srcSet = srcSetWidths ? getSrcSet(src, srcSetWidths, transformOpts) : undefined
  const sizes = sizesProp ?? (width ? widthToSizes(width) : undefined)

  // LQIP: tiny blurred placeholder shown while full image loads (opt-in).
  const lqipUrl = lqip ? transformImage(src, { width: 20, quality: 'auto:low', format: 'auto' }) : null
  const placeholderStyle: React.CSSProperties = loaded || !lqipUrl
    ? { ...style }
    : {
        ...style,
        backgroundImage: `url(${lqipUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        filter: 'blur(20px)',
        transform: 'scale(1.1)',
      }

  return (
    <img
      ref={imgRef}
      src={transformed ?? undefined}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      width={width}
      height={height}
      loading={effectiveLoading}
      decoding="async"
      fetchPriority={fetchPriority}
      className={`optimized-img${loaded ? '' : ' optimized-img-loading'} ${className}`}
      style={placeholderStyle}
      onLoad={handleLoad}
      onError={handleError}
      {...imgProps}
    />
  )
}
