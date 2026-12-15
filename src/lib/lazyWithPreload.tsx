import { createElement, type ComponentProps, type ComponentType } from 'react'

type PreloadableLazy<T extends ComponentType<any>> = T & {
  /** Resolve the module ahead of navigation so the first render never suspends. */
  preload: () => Promise<void>
}

/**
 * Route-level code splitting that can be warmed without waiting for the first
 * render. React.lazy always suspends on its very first render even when the
 * module is already in the browser cache; preloading here stores the resolved
 * component synchronously, so hover/idle prefetch gives instant navigation.
 */
export function lazyWithPreload<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
): PreloadableLazy<T> {
  let loaded: T | null = null
  let error: unknown = null
  let pending: Promise<void> | null = null

  const preload = () => {
    if (loaded) return Promise.resolve()
    if (error) return Promise.reject(error)
    if (!pending) {
      pending = loader()
        .then((mod) => {
          const candidate = (mod as { default?: unknown }).default ?? mod
          if (typeof candidate !== 'function') {
            throw new Error('lazyWithPreload: module did not export a component')
          }
          loaded = candidate as T
          pending = null
        })
        .catch((err) => {
          error = err
          pending = null
          throw err
        })
    }
    return pending
  }

  function LazyRoute(props: ComponentProps<T>) {
    if (error) throw error
    if (!loaded) throw preload()
    return createElement(loaded, props)
  }
  LazyRoute.displayName = 'LazyRoute'
  LazyRoute.preload = preload
  return LazyRoute as unknown as PreloadableLazy<T>
}
