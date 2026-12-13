/**
 * Cuisine tile photography — 5 catchy, presentable photos per cuisine, in a
 * weekly rotation.
 *
 * Every image is professional food photography of that cuisine's own dishes
 * (jollof and stews for Ghanaian, injera platters for African, pasta for
 * Italian, sushi and ramen for Japanese, mezze for Lebanese, tacos for
 * Mexican, pad thai for Asian …), sourced from Pexels under the Pexels
 * licence. Each set was reviewed by eye; no image is shared between two
 * cuisines, so two tiles can never show the same hero.
 *
 * The rotation is a continuous Monday-anchored week count modulo the set
 * size: every Monday the tile steps to the next photo, the same choice for
 * every visitor and every server, and it cycles back after five weeks.
 */
export const CUISINE_IMAGE_SETS: Record<string, string[]> = {
  ghanaian: [
    'https://images.pexels.com/photos/17952748/pexels-photo-17952748.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/34683317/pexels-photo-34683317.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/37171028/pexels-photo-37171028.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/16743486/pexels-photo-16743486.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/9738983/pexels-photo-9738983.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  african: [
    'https://images.pexels.com/photos/37648018/pexels-photo-37648018.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/2291596/pexels-photo-2291596.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/35540044/pexels-photo-35540044.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/8148149/pexels-photo-8148149.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/696205/pexels-photo-696205.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  international: [
    'https://images.pexels.com/photos/7627408/pexels-photo-7627408.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/5531093/pexels-photo-5531093.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/24407353/pexels-photo-24407353.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/39122376/pexels-photo-39122376.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/6287459/pexels-photo-6287459.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  italian: [
    'https://images.pexels.com/photos/31637791/pexels-photo-31637791.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/7473276/pexels-photo-7473276.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/31637793/pexels-photo-31637793.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/6294418/pexels-photo-6294418.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/29253325/pexels-photo-29253325.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  chinese: [
    'https://images.pexels.com/photos/5848609/pexels-photo-5848609.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/11905679/pexels-photo-11905679.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/10027451/pexels-photo-10027451.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/18500865/pexels-photo-18500865.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/41076407/pexels-photo-41076407.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  indian: [
    'https://images.pexels.com/photos/33643313/pexels-photo-33643313.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/36388454/pexels-photo-36388454.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/13612713/pexels-photo-13612713.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/37180955/pexels-photo-37180955.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/3926133/pexels-photo-3926133.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  japanese: [
    'https://images.pexels.com/photos/30874708/pexels-photo-30874708.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/39273903/pexels-photo-39273903.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/11064614/pexels-photo-11064614.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/36292349/pexels-photo-36292349.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/6646351/pexels-photo-6646351.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  lebanese: [
    'https://images.pexels.com/photos/29389647/pexels-photo-29389647.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/32562202/pexels-photo-32562202.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/9213971/pexels-photo-9213971.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/6631954/pexels-photo-6631954.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/31249644/pexels-photo-31249644.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  american: [
    'https://images.pexels.com/photos/4109233/pexels-photo-4109233.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/40690540/pexels-photo-40690540.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/33502810/pexels-photo-33502810.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/15754939/pexels-photo-15754939.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/5779487/pexels-photo-5779487.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  seafood: [
    'https://images.pexels.com/photos/8352777/pexels-photo-8352777.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/6510284/pexels-photo-6510284.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/6426095/pexels-photo-6426095.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/15954348/pexels-photo-15954348.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/37642157/pexels-photo-37642157.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  barbecue: [
    'https://images.pexels.com/photos/8250702/pexels-photo-8250702.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/18936008/pexels-photo-18936008.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/15060447/pexels-photo-15060447.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/37030068/pexels-photo-37030068.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/8250430/pexels-photo-8250430.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  vegetarian: [
    'https://images.pexels.com/photos/17303318/pexels-photo-17303318.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/13788174/pexels-photo-13788174.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/20085552/pexels-photo-20085552.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/4828100/pexels-photo-4828100.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/7660436/pexels-photo-7660436.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  mexican: [
    'https://images.pexels.com/photos/36498696/pexels-photo-36498696.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/5837196/pexels-photo-5837196.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/14930613/pexels-photo-14930613.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/18574183/pexels-photo-18574183.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/5848057/pexels-photo-5848057.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  french: [
    'https://images.pexels.com/photos/5317221/pexels-photo-5317221.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/30403209/pexels-photo-30403209.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/37888518/pexels-photo-37888518.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/29445730/pexels-photo-29445730.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/8753629/pexels-photo-8753629.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  asian: [
    'https://images.pexels.com/photos/104884/pexels-photo-104884.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/39999747/pexels-photo-39999747.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/12561883/pexels-photo-12561883.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/16266742/pexels-photo-16266742.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/12188535/pexels-photo-12188535.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
}

/** A Monday; the rotation is a continuous count of weeks since this date, so
 *  it steps every Monday and never jumps at a year boundary the way an ISO
 *  week number modulo would (week 52 → week 1 skips the cycle). */
const ROTATION_EPOCH_UTC = Date.UTC(2026, 0, 5)
const WEEK_MS = 7 * 86_400_000

/** Weeks since the epoch — the rotation step. */
export function cuisineWeekIndex(date: Date = new Date()): number {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.floor((day - ROTATION_EPOCH_UTC) / WEEK_MS)
}

/** The week's photo for a cuisine: `set[week % set length]`, cycling forever. */
export function cuisineImage(key: string | null | undefined, date: Date = new Date()): string | null {
  if (!key) return null
  const set = CUISINE_IMAGE_SETS[String(key).toLowerCase()]
  if (!set || set.length === 0) return null
  const index = ((cuisineWeekIndex(date) % set.length) + set.length) % set.length
  return set[index]
}
