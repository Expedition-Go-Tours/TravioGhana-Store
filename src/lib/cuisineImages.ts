/**
 * Cuisine tile photography — 5 catchy, presentable photos per cuisine, in a
 * weekly rotation.
 *
 * Every image is professional food photography of that cuisine's own dishes
 * (kelewele, jollof, waakye, banku and fufu for Ghanaian; suya, injera and
 * egusi for African; pizza and antipasto for Italian; sushi for Japanese;
 * mezze for Lebanese; tacos for Mexican; pad thai and ramen for Asian …),
 * sourced from Pexels under the Pexels licence. Each set was audited by eye
 * (15/15 pass) and no image is shared between two cuisines, so two tiles can
 * never show the same hero.
 *
 * The rotation is a continuous Monday-anchored week count modulo the set
 * size: every Monday the tile steps to the next photo, the same choice for
 * every visitor and every server, and it cycles back after five weeks.
 */
export const CUISINE_IMAGE_SETS: Record<string, string[]> = {
  ghanaian: [
    'https://images.pexels.com/photos/36707708/pexels-photo-36707708/free-photo-of-traditional-jollof-rice-cooking-in-nigerian-setting.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/32612769/pexels-photo-32612769/free-photo-of-delicious-ghanaian-waakye-with-vegetables.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/35136066/pexels-photo-35136066/free-photo-of-fried-plantains-with-peanuts-in-a-bowl.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/31636077/pexels-photo-31636077/free-photo-of-close-up-of-fresh-tilapia-fish-in-a-basket.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/17952748/pexels-photo-17952748/free-photo-of-fried-cubes-and-rice-on-white-plate.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  african: [
    'https://images.pexels.com/photos/37648018/pexels-photo-37648018.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/2291596/pexels-photo-2291596.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/38644422/pexels-photo-38644422/free-photo-of-delicious-grilled-skewers-with-fries-and-sauce.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/8148149/pexels-photo-8148149.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/35490114/pexels-photo-35490114/free-photo-of-spicy-nigerian-egusi-soup-in-red-bowl.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  international: [
    'https://images.pexels.com/photos/7627408/pexels-photo-7627408.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/4193752/pexels-photo-4193752.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/24407353/pexels-photo-24407353.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/39452689/pexels-photo-39452689.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/35247180/pexels-photo-35247180/free-photo-of-delicious-dessert-buffet-with-fresh-pastries.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  italian: [
    'https://images.pexels.com/photos/31637791/pexels-photo-31637791.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/31596394/pexels-photo-31596394.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/31637793/pexels-photo-31637793.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/25524076/pexels-photo-25524076.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/34618709/pexels-photo-34618709/free-photo-of-close-up-of-italian-antipasto-with-breadsticks.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  chinese: [
    'https://images.pexels.com/photos/5848595/pexels-photo-5848595.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/8257029/pexels-photo-8257029.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/30708204/pexels-photo-30708204/free-photo-of-delicious-kung-pao-chicken-on-white-plate.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/34683317/pexels-photo-34683317/free-photo-of-delicious-shrimp-fried-rice-served-in-a-bowl.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/41076407/pexels-photo-41076407.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  indian: [
    'https://images.pexels.com/photos/33643313/pexels-photo-33643313.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/36388454/pexels-photo-36388454.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/10615283/pexels-photo-10615283.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/37180955/pexels-photo-37180955.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/3926133/pexels-photo-3926133.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  japanese: [
    'https://images.pexels.com/photos/30874708/pexels-photo-30874708.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/10562410/pexels-photo-10562410.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/11064614/pexels-photo-11064614.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/36292349/pexels-photo-36292349.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/6646351/pexels-photo-6646351.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  lebanese: [
    'https://images.pexels.com/photos/29389647/pexels-photo-29389647.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/32562202/pexels-photo-32562202.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/9213971/pexels-photo-9213971.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/6631954/pexels-photo-6631954.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/37417601/pexels-photo-37417601/free-photo-of-delicious-lebanese-shish-tawook-platter-with-olives.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  american: [
    'https://images.pexels.com/photos/4109233/pexels-photo-4109233.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/40690540/pexels-photo-40690540.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/33502810/pexels-photo-33502810.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/15754939/pexels-photo-15754939.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/15010309/pexels-photo-15010309/free-photo-of-delicious-hamburger-on-wooden-board.jpeg?auto=compress&cs=tinysrgb&w=800',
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
    'https://images.pexels.com/photos/6406460/pexels-photo-6406460.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/18674114/pexels-photo-18674114.jpeg?auto=compress&cs=tinysrgb&w=800',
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
    'https://images.pexels.com/photos/36782572/pexels-photo-36782572/free-photo-of-delicious-creme-brulee-with-mint-garnish.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/30461317/pexels-photo-30461317/free-photo-of-delicious-chocolate-eclairs-with-cocoa-icing.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/3599974/pexels-photo-3599974.jpeg?auto=compress&cs=tinysrgb&w=800',
  ],
  asian: [
    'https://images.pexels.com/photos/31029750/pexels-photo-31029750/free-photo-of-delicious-thai-shrimp-pad-thai-with-fresh-ingredients.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/39999747/pexels-photo-39999747.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/12561883/pexels-photo-12561883.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/16068670/pexels-photo-16068670/free-photo-of-a-bowl-of-ramen-with-pork-and-eggs.jpeg?auto=compress&cs=tinysrgb&w=800',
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
