/**
 * Cuisine tile photography — 5 real, dish-matched photos per cuisine, in a
 * weekly rotation.
 *
 * Every image is a photograph of that cuisine's actual food (jollof and
 * waakye for Ghanaian, suya and egusi for African, pizza/pasta/tiramisu for
 * Italian …), sourced from Wikimedia Commons (per-file free licences). No
 * image is shared between two cuisines, so two tiles can never show the same
 * hero — the bug this replaced.
 *
 * The rotation is the ISO week number modulo the set size: every Monday the
 * tile steps to the next photo, the same choice for every visitor and every
 * server, and it cycles back after five weeks.
 */
export const CUISINE_IMAGE_SETS: Record<string, string[]> = {
  ghanaian: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Jollof_rice_with_vegetable.jpg/960px-Jollof_rice_with_vegetable.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Waakye_with_kelewele%2C_spaghetti%2C_salad%2C_stew_and_shito.jpg/960px-Waakye_with_kelewele%2C_spaghetti%2C_salad%2C_stew_and_shito.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/JOLLOF_RICE_WITH_CHICKEN.jpg/960px-JOLLOF_RICE_WITH_CHICKEN.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Banku_and_Palmnut_soup.jpg/960px-Banku_and_Palmnut_soup.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/BALLS_OF_BANKU.jpg/960px-BALLS_OF_BANKU.jpg',
  ],
  african: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Moamba_traditional_dish_in_Luanda.JPG/960px-Moamba_traditional_dish_in_Luanda.JPG',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/SuyavarietiesTX.JPG/960px-SuyavarietiesTX.JPG',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Boiled_plantain_with_pea_and_garden_eggs_stew.jpg/960px-Boiled_plantain_with_pea_and_garden_eggs_stew.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Preparation_of_okro_stew._%28palm_oil_allowed_to_fry%29.jpg/960px-Preparation_of_okro_stew._%28palm_oil_allowed_to_fry%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/The_Buka_07.jpg/960px-The_Buka_07.jpg',
  ],
  international: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Buffet_%2828907626263%29.jpg/960px-Buffet_%2828907626263%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Buffet_dishes_at_Khua_Din_Restaurant.jpg/960px-Buffet_dishes_at_Khua_Din_Restaurant.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Buffet_in_hong_kong.jpg/960px-Buffet_in_hong_kong.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/China_buffet_%281278928582%29.jpg/960px-China_buffet_%281278928582%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/Miao_Ji_Xiang_Buddhist_vegan_buffet_in_Shaibu%2C_Shenzhen.jpg/960px-Miao_Ji_Xiang_Buddhist_vegan_buffet_in_Shaibu%2C_Shenzhen.jpg',
  ],
  italian: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Margherita_Originale.JPG/960px-Margherita_Originale.JPG',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Espaguetis_carbonara.jpg/960px-Espaguetis_carbonara.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Tiramisu_-_Raffaele_Diomede.jpg/960px-Tiramisu_-_Raffaele_Diomede.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/A_Pasta_dish_with_meatballs_and_tomato_sauce.jpg/960px-A_Pasta_dish_with_meatballs_and_tomato_sauce.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Margherita_pizza_on_plate.jpg/960px-Margherita_pizza_on_plate.jpg',
  ],
  chinese: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Dim_sum_dumplings_by_brappy%21_in_Gongguan_Market%2C_Taipei.jpg/960px-Dim_sum_dumplings_by_brappy%21_in_Gongguan_Market%2C_Taipei.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/2016-08-27_Peking_Duck_at_Great_Wall_Restaurant_Beijing_anagoria.jpg/960px-2016-08-27_Peking_Duck_at_Great_Wall_Restaurant_Beijing_anagoria.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Arroz_chaufa_simple.JPG/960px-Arroz_chaufa_simple.JPG',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/Vegetable_Seedling_Dumplings.jpg/960px-Vegetable_Seedling_Dumplings.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Steamed_Cabbage_Dim-Sum_Dumplings_%288191187970%29.jpg/960px-Steamed_Cabbage_Dim-Sum_Dumplings_%288191187970%29.jpg',
  ],
  indian: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Butter_chicken_med_raita_og_naan_%285158340847%29.jpg/960px-Butter_chicken_med_raita_og_naan_%285158340847%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Butter_Nan_and_Chicken_Tikka_Masala.jpg/960px-Butter_Nan_and_Chicken_Tikka_Masala.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/New_Punjab_Club_food_spread.jpg/960px-New_Punjab_Club_food_spread.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Indian-Food-wikicont.jpg/960px-Indian-Food-wikicont.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Naan-and-Curry-1.jpg/960px-Naan-and-Curry-1.jpg',
  ],
  japanese: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/Sushi_Plate_in_Organic_Sushi_Prague_4.jpg/960px-Sushi_Plate_in_Organic_Sushi_Prague_4.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Tsukemen_at_a_Tokyo_restaurant.jpg/960px-Tsukemen_at_a_Tokyo_restaurant.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Tempura-Udon-Nudeln.JPG/960px-Tempura-Udon-Nudeln.JPG',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Tempura_Udon_in_Jakarta_1.jpg/960px-Tempura_Udon_in_Jakarta_1.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Meal_at_Udon-tei_in_Nara.jpg/960px-Meal_at_Udon-tei_in_Nara.jpg',
  ],
  lebanese: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Lebanon%2C_Baalbek%2C_Lebanese_Shawarma.jpg/960px-Lebanon%2C_Baalbek%2C_Lebanese_Shawarma.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Lula_kebab_2.jpg/960px-Lula_kebab_2.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Lebanon%2C_Baalbek%2C_Lebanese_Hummus.jpg/960px-Lebanon%2C_Baalbek%2C_Lebanese_Hummus.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/Mixed_Plate_%283186676853%29.jpg/960px-Mixed_Plate_%283186676853%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Hummus%26ful.jpg/960px-Hummus%26ful.jpg',
  ],
  american: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Hamburger_and_fries_at_Deliroom_Ukkohauki_close_up.jpg/960px-Hamburger_and_fries_at_Deliroom_Ukkohauki_close_up.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Dallas_BBQ_-_BBQ_Ribs_%26_Chicken_Combo_%2843645663714%29.jpg/960px-Dallas_BBQ_-_BBQ_Ribs_%26_Chicken_Combo_%2843645663714%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Homemade_macaroni_and_cheese.jpg/960px-Homemade_macaroni_and_cheese.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/Plate_of_brisket%2C_BBQ_ribs%2C_pulled_pork%2C_South_Texas_beans_and_pickled_jalape%C3%B1os_from_the_Pinkerton%27s_BBQ_San_Antonio_location.jpg/960px-Plate_of_brisket%2C_BBQ_ribs%2C_pulled_pork%2C_South_Texas_beans_and_pickled_jalape%C3%B1os_from_the_Pinkerton%27s_BBQ_San_Antonio_location.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Flickr_stuart_spivack_173603796--Macaroni_and_cheese.jpg/960px-Flickr_stuart_spivack_173603796--Macaroni_and_cheese.jpg',
  ],
  seafood: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Uskumru_%28grilled%29.jpg/960px-Uskumru_%28grilled%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Jumbo_Lump_Crab_Cake_%2820800485648%29.jpg/960px-Jumbo_Lump_Crab_Cake_%2820800485648%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Broiled_oysters_dish.jpg/960px-Broiled_oysters_dish.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Lobster_Thermidor.jpg/960px-Lobster_Thermidor.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/01_Food_in_Gran_Canaria_-_fish_and_seafood_mixed_grill_plate.jpg/960px-01_Food_in_Gran_Canaria_-_fish_and_seafood_mixed_grill_plate.jpg',
  ],
  barbecue: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Yakitori_004.jpg/960px-Yakitori_004.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Chicken_BBQ_%28Yakitori%29_and_boiled_quail_eggs_%2829896272490%29.jpg/960px-Chicken_BBQ_%28Yakitori%29_and_boiled_quail_eggs_%2829896272490%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7b/Yakitori_012.jpg/960px-Yakitori_012.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/JOH_8454_-_Raku.jpg/960px-JOH_8454_-_Raku.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Yakitori_stand_2006_%28121752794%29.jpg/960px-Yakitori_stand_2006_%28121752794%29.jpg',
  ],
  vegetarian: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Vegetable_Salad_%28Unsplash%29.jpg/960px-Vegetable_Salad_%28Unsplash%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Vegan_Madras_Curry_with_Eggplant_%284713705096%29.jpg/960px-Vegan_Madras_Curry_with_Eggplant_%284713705096%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Vegan_broccoli_bowl_%2813224374624%29.jpg/960px-Vegan_broccoli_bowl_%2813224374624%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Salad_bowl%2C_Kiedrich.jpg/960px-Salad_bowl%2C_Kiedrich.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Vegan_Lunch_at_FreshBowl_in_Yaletown%2C_Vancouver_%287853285328%29.jpg/960px-Vegan_Lunch_at_FreshBowl_in_Yaletown%2C_Vancouver_%287853285328%29.jpg',
  ],
  cafe: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Cappuccino_with_latte_art_on_Coffee_Right_in_Brno%2C_Brno-City_District.jpg/960px-Cappuccino_with_latte_art_on_Coffee_Right_in_Brno%2C_Brno-City_District.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Closeup_of_a_cup_of_latte_art_with_coffee_powder.jpg/960px-Closeup_of_a_cup_of_latte_art_with_coffee_powder.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Cup_of_coffee_with_latte_art_2016.jpg/960px-Cup_of_coffee_with_latte_art_2016.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Latte_and_dark_coffee.jpg/960px-Latte_and_dark_coffee.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Making_of_Latte_art_of_cappuccino_on_Coffee_Right_in_Brno%2C_Brno-City_District.jpg/960px-Making_of_Latte_art_of_cappuccino_on_Coffee_Right_in_Brno%2C_Brno-City_District.jpg',
  ],
  mexican: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Mexican_Taco.jpg/960px-Mexican_Taco.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/Tacos_de_pescado_estilo_Ensenada.jpg/960px-Tacos_de_pescado_estilo_Ensenada.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Oaxacalifornia_Burrito_cross_section.jpg/960px-Oaxacalifornia_Burrito_cross_section.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Mexican_Quesadilla.jpg/960px-Mexican_Quesadilla.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/New_Mexican_food.jpg/960px-New_Mexican_food.jpg',
  ],
  french: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Creme_brulee_dessert_at_jellyfish_seafood_restaurant.jpg/960px-Creme_brulee_dessert_at_jellyfish_seafood_restaurant.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Breakfast_at_a_cafe_with_croissant_and_jam_in_the_morning.jpg/960px-Breakfast_at_a_cafe_with_croissant_and_jam_in_the_morning.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Creme_Brul%C3%A9e.jpg/960px-Creme_Brul%C3%A9e.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Woman_having_breakfast_at_a_table_in_a_cafe_with_a_croissant_and_water_bottle.jpg/960px-Woman_having_breakfast_at_a_table_in_a_cafe_with_a_croissant_and_water_bottle.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Creme_Brul%C3%A9e_%28porciones%29.jpg/960px-Creme_Brul%C3%A9e_%28porciones%29.jpg',
  ],
  asian: [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Pad_Thai_with_Pork_-_Unithai.jpg/960px-Pad_Thai_with_Pork_-_Unithai.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5d/Pho_Vietnamese_noodle_soup_in_Ho_Chi_Minh_City%2C_Vietnam.jpg/960px-Pho_Vietnamese_noodle_soup_in_Ho_Chi_Minh_City%2C_Vietnam.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/Thai-Pad-Thai_2023-06-04.jpg/960px-Thai-Pad-Thai_2023-06-04.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Chicken_satay_on_banana_leaf_in_Java.jpg/960px-Chicken_satay_on_banana_leaf_in_Java.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/10/Pho_ga_%28noodle_soup_with_chicken%29%2C_Hanoi_%286945821707%29.jpg/960px-Pho_ga_%28noodle_soup_with_chicken%29%2C_Hanoi_%286945821707%29.jpg',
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
