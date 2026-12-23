import {
  Armchair,
  Bath,
  BedDouble,
  BedSingle,
  Briefcase,
  BrushCleaning,
  Building2,
  Car,
  Cctv,
  CigaretteOff,
  Coffee,
  ConciergeBell,
  CookingPot,
  DoorOpen,
  Dumbbell,
  FireExtinguisher,
  Flame,
  Flower2,
  KeyRound,
  Landmark,
  Luggage,
  Mountain,
  Plane,
  PlugZap,
  Ruler,
  ShieldCheck,
  Siren,
  Snowflake,
  Sparkles,
  Trees,
  Tv,
  Utensils,
  WashingMachine,
  Waves,
  WavesLadder,
  Wifi,
  Wine,
} from 'lucide-react'

/**
 * One icon vocabulary for property facilities, shared by the Key Info
 * facilities grid and the "Most popular facilities" summary. Keeping the
 * matching here means the two surfaces can never drift.
 */
export default function FacilityIcon({
  label,
  size = 18,
  className,
}: {
  label: string
  size?: number
  className?: string
}) {
  const value = label.toLowerCase()
  const props = {
    size,
    strokeWidth: 2.2,
    className,
    'aria-hidden': true as const,
  }

  if (/wi-?fi|internet/.test(value)) return <Wifi {...props} />
  if (/air conditioning|air-conditioning|a\/c|climate/.test(value)) {
    return <Snowflake {...props} />
  }
  if (/heating|sauna/.test(value)) return <Flame {...props} />
  if (/electric vehicle|charging station|charger|\bplug\b/.test(value)) {
    return <PlugZap {...props} />
  }
  if (/washing machine|washer|laundry/.test(value)) return <WashingMachine {...props} />
  if (/kitchen/.test(value)) return <CookingPot {...props} />
  if (/bath|shower|toilet|hot tub|jacuzzi|bathtub/.test(value)) return <Bath {...props} />
  if (/\btv\b|television|flat[- ]?screen/.test(value)) return <Tv {...props} />
  if (/minibar|mini bar/.test(value)) return <Wine {...props} />
  if (/pool/.test(value)) return <WavesLadder {...props} />
  if (/\bocean|beach|water|riverfront|\bsea\b|\blake\b/.test(value)) {
    return <Waves {...props} />
  }
  if (/spa|wellness/.test(value)) return <Flower2 {...props} />
  if (/balcony|patio/.test(value)) return <DoorOpen {...props} />
  if (/garden|wildlife|safari|outdoors/.test(value)) return <Trees {...props} />
  if (/city view|skyline/.test(value)) return <Building2 {...props} />
  if (/view|mountain|terrace/.test(value)) return <Mountain {...props} />
  if (/breakfast|coffee/.test(value)) return <Coffee {...props} />
  if (/room only|half board|full board|all inclusive|meal plan/.test(value)) {
    return <Utensils {...props} />
  }
  if (/food|drink|restaurant|dining|bar/.test(value)) return <Utensils {...props} />
  if (/m²|m2|ft²|sq\.?\s*ft|square (feet|metres?|meters?)/.test(value)) {
    return <Ruler {...props} />
  }
  if (/\bbed\b|\bbeds\b|bunk|king|queen/.test(value)) {
    return /\bsingle\b|\btwin\b/.test(value)
      ? <BedSingle {...props} />
      : <BedDouble {...props} />
  }
  if (/key card|keycard|access card/.test(value)) return <KeyRound {...props} />
  if (/front desk|concierge|reception|24-hour|24 hour/.test(value)) {
    return <ConciergeBell {...props} />
  }
  if (/housekeeping|house keeping|cleaning/.test(value)) return <BrushCleaning {...props} />
  if (/luggage|baggage/.test(value)) return <Luggage {...props} />
  if (/fire extinguisher|extinguisher/.test(value)) return <FireExtinguisher {...props} />
  if (/smoke alarm|alarm|siren/.test(value)) return <Siren {...props} />
  if (/cctv|surveillance|camera/.test(value)) return <Cctv {...props} />
  if (/safety|security/.test(value)) return <ShieldCheck {...props} />
  if (/city centre|city center|central/.test(value)) return <Building2 {...props} />
  if (/non-smoking|smoke-free/.test(value)) return <CigaretteOff {...props} />
  if (/getting around|transport/.test(value)) return <Car {...props} />
  if (/parking/.test(value)) return <Car {...props} />
  if (/airport|shuttle/.test(value)) return <Plane {...props} />
  if (/fitness|gym/.test(value)) return <Dumbbell {...props} />
  if (/apartment|suite|room/.test(value)) return <BedDouble {...props} />
  if (/business|conference|event/.test(value)) return <Briefcase {...props} />
  if (/lounge/.test(value)) return <Armchair {...props} />
  if (/castle|landmark|historic/.test(value)) return <Landmark {...props} />
  if (/services/.test(value)) return <ConciergeBell {...props} />
  if (/general/.test(value)) return <Building2 {...props} />
  return <Sparkles {...props} />
}
