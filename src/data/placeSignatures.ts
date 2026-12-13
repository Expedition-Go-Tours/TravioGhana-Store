/**
 * The single line that sits under a place's name on its card — the green
 * icon line in the places card design:
 *
 *     [icon] Rainforest canopy walk
 *
 * It is *editorial*, not generated. Nothing in the catalogue can produce it:
 * `category` describes a family of places ("Nature & Wildlife"), and the
 * `chips` the API derives from `about` famously mislabel places (Accra Mall
 * shipped with "Wildlife viewing"). So each phrase is written by hand, one
 * per slug, and the card hides the line when a place has no entry — a card
 * with no signature still looks finished.
 *
 * Rules (enforced by `npm run signatures:audit`, which also runs in prebuild):
 *   - at most 26 characters, because the line is one row of a 295px card
 *   - sentence case, no trailing full stop, no quotes
 *   - a fact about the place, never a sales line ("Best day ever")
 *   - physical or historical where possible: what you see, stand in, or walk
 *
 * `npm run signatures:list` prints the places that are actually on the places
 * page, in section order, so the phrases can be written in the order they ship.
 */
export const PLACE_SIGNATURES: Readonly<Record<string, string>> = {
  // Signature entries land here, keyed by the place's slug.
}

/** Longest signature the card can render without wrapping to a second row. */
export const SIGNATURE_MAX_LENGTH = 26

/**
 * The signature for a place, or null when it has none. Trims so a stray space
 * in the map can never render an empty line under the title.
 */
export function placeSignature(slug: string | null | undefined): string | null {
  if (!slug) return null
  const phrase = PLACE_SIGNATURES[slug]?.trim()
  return phrase ? phrase : null
}
