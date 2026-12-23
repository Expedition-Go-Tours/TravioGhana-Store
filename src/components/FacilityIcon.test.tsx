import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import FacilityIcon from './FacilityIcon'

function iconClass(label: string): string {
  const { container, unmount } = render(<FacilityIcon label={label} size={14} />)
  const className = container.querySelector('svg')?.getAttribute('class') || ''
  unmount()
  return className
}

describe('FacilityIcon', () => {
  it.each([
    ['Free WiFi', 'lucide-wifi'],
    ['Internet', 'lucide-wifi'],
    ['Air conditioning', 'lucide-snowflake'],
    ['Heating', 'lucide-flame'],
    ['Sauna', 'lucide-flame'],
    ['Electric vehicle charging station', 'lucide-plug-zap'],
    ['Washing machine', 'lucide-washing-machine'],
    ['Kitchen', 'lucide-cooking-pot'],
    ['Private bathroom', 'lucide-bath'],
    ['Shared bathroom', 'lucide-bath'],
    ['Private hot tub', 'lucide-bath'],
    ['Flat-screen TV', 'lucide-tv'],
    ['Minibar', 'lucide-wine'],
    ['Swimming pool', 'lucide-waves-ladder'],
    ['Balcony', 'lucide-door-open'],
    ['Terrace', 'lucide-mountain'],
    ['Garden view', 'lucide-trees'],
    ['Ocean views', 'lucide-waves'],
    ['City views', 'lucide-building-2'],
    ['Executive lounge', 'lucide-armchair'],
    ['Near Elmina Castle', 'lucide-landmark'],
    ['Breakfast included', 'lucide-coffee'],
    ['Room only', 'lucide-utensils'],
    ['Half board', 'lucide-utensils'],
    ['28 m²', 'lucide-ruler'],
    ['400 ft²', 'lucide-ruler'],
    ['1 Queen Size Bed', 'lucide-bed-double'],
    ['1 Single Bed', 'lucide-bed-single'],
  ])('maps %s to %s', (label, expected) => {
    expect(iconClass(label)).toContain(expected)
  })

  it('uses a feature icon fallback instead of a plain check', () => {
    const fallback = iconClass('Custom feature without a mapping')
    expect(fallback).toContain('lucide-sparkles')
    expect(fallback).not.toContain('lucide-check')
  })
})
