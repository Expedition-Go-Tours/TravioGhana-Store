/**
 * Region tiles show the place, not the plate: real photographs of each Ghana
 * region's landmark or landscape — Independence Avenue at night for Greater
 * Accra, Kumasi streets for Ashanti, Cape Coast castle for Central, Nzulezo
 * for Western, Wli Waterfalls for Volta, Mole for the North …
 *
 * Source: Wikimedia Commons (CC BY-SA / CC BY, per file). Files are hotlinked
 * from upload.wikimedia.org; the tiles are decorative so no attribution line is
 * rendered, but the credits live here:
 *
 *   Greater Accra — "23 Independence Avenue…By Night"
 *   Ashanti        — "A busy monday in Kumasi"
 *   Eastern        — "Boti Falls and environs 01"
 *   Central        — "Bedrijvigheid op het strand met fort … Cape Coast" (RCE)
 *   Western        — "A house built on water" (Nzulezo)
 *   Volta          — "Walkway to Wli Waterfalls"
 *   Northern       — road to Mole National Park
 *   Bono           — "Sunyani Township"
 *   Bono East      — "Brong Ahafo Region - Ghana"
 *   Ahafo          — "Brong Ahafo Region - Ghana"
 *   Western North  — "Ankasa Conservation 1"
 *   Oti            — "Hiking at Kyabobo National Park"
 *   North East     — "Gambaga chief palace"
 *   Savannah       — "A pair of Bohor Reedbucks" (Mole)
 *   Upper East     — "Sunset in Bolgatanga"
 *   Upper West     — "Drone shot of Wa Naa palace"
 */
export const GHANA_REGION_IMAGES: Record<string, string> = {
  'greater accra':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/23_Independence_Avenue%E2%80%A6.By_Night.jpg/960px-23_Independence_Avenue%E2%80%A6.By_Night.jpg',
  ashanti:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/A_busy_monday_in_Kumasi.jpg/960px-A_busy_monday_in_Kumasi.jpg',
  eastern:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Boti_Falls_and_environs_01.jpg/960px-Boti_Falls_and_environs_01.jpg',
  central:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Bedrijvigheid_op_het_strand_met_fort_op_de_achtergrond_-_Cape_Coast_-_20373081_-_RCE.jpg/960px-Bedrijvigheid_op_het_strand_met_fort_op_de_achtergrond_-_Cape_Coast_-_20373081_-_RCE.jpg',
  western:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/A_house_built_on_water.jpg/960px-A_house_built_on_water.jpg',
  volta:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Walkway_to_Wli_Waterfalls.JPG/960px-Walkway_to_Wli_Waterfalls.JPG',
  northern:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/20210529_214329_This_is_a_road_leading_to_the_Mole_National_Park_motel.jpg/960px-20210529_214329_This_is_a_road_leading_to_the_Mole_National_Park_motel.jpg',
  bono:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Sunyani_Township.jpg/960px-Sunyani_Township.jpg',
  'bono east':
    'https://commons.wikimedia.org/wiki/Special:FilePath/Brong%20Ahafo%20Region%20-%20Ghana.jpg?width=800',
  ahafo:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Brong_Ahafo_Region_-_Ghana.jpg/960px-Brong_Ahafo_Region_-_Ghana.jpg',
  'western north':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Ankasa_Conservation_1.jpg/960px-Ankasa_Conservation_1.jpg',
  oti:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Hiking_at_Kyabobo_National_Park.jpg/960px-Hiking_at_Kyabobo_National_Park.jpg',
  'north east':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Gambaga_chief_palace_in_North_East_Region.jpg/960px-Gambaga_chief_palace_in_North_East_Region.jpg',
  savannah:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/A_pair_of_Bohor_Reedbucks.jpg/960px-A_pair_of_Bohor_Reedbucks.jpg',
  'upper east':
    'https://commons.wikimedia.org/wiki/Special:FilePath/Sunset%20in%20Bolgatanga.jpg?width=800',
  'upper west':
    'https://commons.wikimedia.org/wiki/Special:FilePath/Drone%20shot%20of%20Wa%20Naa%20palace.jpg?width=800',
}

export function regionImage(region: string | null | undefined): string | null {
  if (!region) return null
  return GHANA_REGION_IMAGES[String(region).toLowerCase()] ?? null
}
