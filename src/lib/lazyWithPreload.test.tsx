import { Suspense } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { lazyWithPreload } from './lazyWithPreload'

function Hello({ name }: { name: string }) {
  return <div>Hello {name}</div>
}

describe('lazyWithPreload', () => {
  it('renders synchronously after preload without a Suspense fallback', async () => {
    const LazyHello = lazyWithPreload(async () => ({ default: Hello }))
    await LazyHello.preload()

    render(
      <Suspense fallback={<span>Loading...</span>}>
        <LazyHello name="Ghana" />
      </Suspense>,
    )

    expect(screen.getByText('Hello Ghana')).toBeInTheDocument()
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument()
  })
})
