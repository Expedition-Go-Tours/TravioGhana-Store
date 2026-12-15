import type { LucideIcon } from 'lucide-react'
import {
  Church,
  Coffee,
  Compass,
  Dices,
  FerrisWheel,
  Hotel,
  Landmark,
  Mountain,
  Palette,
  ShoppingBasket,
  Ticket,
  Trees,
  Waves,
} from 'lucide-react'

/**
 * Category → glyph, the one mapping every place surface shares: the card's
 * signature line, the no-photo placeholder and the Continue Planning card's
 * category row.
 *
 * The pin means *where a place is* and nothing else. A card that uses it as a
 * bullet for the category or the type badge ends up with three pins, which
 * reads as three locations; anything this table cannot classify gets the
 * compass instead.
 */
const PLACE_ICONS: { re: RegExp; Icon: LucideIcon }[] = [
  { re: /castle|fort|palace|museum|memorial|heritage|ruin|monument|theatre/i, Icon: Landmark },
  { re: /gallery|art|craft|culture|studio|workshop/i, Icon: Palette },
  { re: /market|shopping|mall|gift|shop|boutique/i, Icon: ShoppingBasket },
  { re: /beach|waterfront|coast|island|estuary|lake|river/i, Icon: Waves },
  { re: /park|reserve|sanctuary|forest|garden|zoo|wildlife|nature|conservation/i, Icon: Trees },
  { re: /church|cathedral|mosque|temple|diocese/i, Icon: Church },
  { re: /casino|games|adventure|entertainment|cinema|zipline|surf/i, Icon: Dices },
  { re: /family|kids|child|playground|recreation|fun|fairground/i, Icon: FerrisWheel },
  { re: /dining|café|cafe|restaurant|food|bar|grill|night/i, Icon: Coffee },
  { re: /hotel|resort|lodge|guest|spa|fitness|wellness/i, Icon: Hotel },
  { re: /tour|travel|experience|shuttle|taxi/i, Icon: Ticket },
  { re: /mountain|hill|waterfall|scenic|landmark|viewpoint/i, Icon: Mountain },
]

/** The glyph for a place's category, or a compass when nothing matches. */
export function placeIcon(category: string | null | undefined): LucideIcon {
  const text = String(category || '')
  return PLACE_ICONS.find((entry) => entry.re.test(text))?.Icon ?? Compass
}
