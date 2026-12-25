import { useState, useCallback, useRef, useEffect } from 'react'
import { transformImage, getSrcSet, optimizedLocalSrcSet } from '@/lib/image'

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
  /** Visual quality tier for CDN transforms. Cards/thumbs use `auto:eco` to
   *  cut bytes; hero and large art use `auto:good`. */
  quality?: 'auto:good' | 'auto:eco' | 'auto:low'
  /**
   * Intrinsic width (px) of a Vite-bundled `/assets/*` source. Bundled assets
   * are not on Cloudinary, so they go through Vercel Image Optimization; this
   * caps the srcset at the real source width so we never upscale. Ignored for
   * remote CDN images.
   */
  intrinsicWidth?: number
}

/**
 * Responsive srcSet widths for a given base width.
 * Two widths (1x/2x) cover the common DPRs without multiplying Cloudinary
 * transform variants (each unique width is an on-the-fly transform). Callers
 * pass the 1x display box.
 */
function buildBreakpoints(width: number): number[] {
  // Three rungs let the browser pick a middle DPR candidate instead of
  // jumping straight from 1x to 2x (e.g. 420 → 630 → 840 for a phone card).
  return [...new Set([width, Math.round(width * 1.5), width * 2])].filter(
    (value) => value > 0,
  )
}

/**
 * Map a CSS pixel width to a viewport-based `sizes` descriptor.
 * Small fixed boxes (thumbnails ≤320px) declare their exact width so they
 * never fetch a 100vw candidate; larger boxes keep the app's responsive
 * 100vw mobile / half-width desktop rhythm.
 */
function widthToSizes(width: number): string {
  if (width <= 320) return `${width}px`
  if (width <= 800) return `(max-width: 768px) 100vw, ${width}px`
  return `(max-width: 768px) 100vw, (max-width: 1200px) 50vw, ${width}px`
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
  quality = 'auto:good',
  intrinsicWidth,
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
  // Unsplash/Wikimedia URL rewrites in transformImage). Everything else goes
  // through untouched.
  const canTransform =
    src?.includes('cloudinary') ||
    src?.includes('images.unsplash.com') ||
    (src?.includes('commons.wikimedia.org') && src?.includes('Special:FilePath'))

  // --- Missing source: render a visible placeholder rather than an
  // invisible <img> (a src-less <img> has nothing to paint). ---
  if (!src) {
    return (
      <img
        ref={imgRef}
        alt={alt}
        width={width}
        height={height}
        decoding="async"
        className={`optimized-img optimized-img-empty ${className}`}
        style={style}
        {...imgProps}
      />
    )
  }

  // --- Vite-bundled assets: Vercel Image Optimization (AVIF/WebP) ---
  // `src` stays the original file so local dev / non-optimizer builds still
  // render; production gets a srcset capped at the asset's intrinsic width.
  if (src && src.startsWith('/assets/')) {
    const localSrcSet = optimizedLocalSrcSet(src, intrinsicWidth, import.meta.env.PROD)
    const localSizes = localSrcSet
      ? (sizesProp ?? (width ? widthToSizes(width) : undefined))
      : sizesProp
    return (
      <img
        ref={imgRef}
        src={src}
        srcSet={localSrcSet ?? undefined}
        sizes={localSizes}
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

  // --- Non-optimized paths (transform-incapable and Google hosts) ---
  if (!canTransform && !src.includes('googleusercontent')) {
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
    quality,
    format: 'auto' as const,
    ...(crop ? { crop } : {}),
    ...(width && fit ? { fit } : {}),
    ...(gravity ? { gravity } : {}),
  }

  const srcSetWidths = width ? buildBreakpoints(width) : undefined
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
