import {
  BedDouble,
  Building2,
  CalendarDays,
  CalendarX,
  Car,
  Check,
  CigaretteOff,
  Clock,
  CreditCard,
  Dumbbell,
  Flower2,
  MapPin,
  Mountain,
  PartyPopper,
  PawPrint,
  Plane,
  ShieldCheck,
  Star,
  Tag,
  UserCheck,
  Users,
  Utensils,
  WavesLadder,
  Wifi,
} from 'lucide-react'
import type { StayFeatureIcon } from '../../lib/stayDetail'

const ICONS = {
  pool: WavesLadder,
  spa: Flower2,
  food: Utensils,
  wifi: Wifi,
  parking: Car,
  plane: Plane,
  fitness: Dumbbell,
  kitchen: Utensils,
  family: Users,
  room: BedDouble,
  view: Mountain,
  star: Star,
  deal: Tag,
  calendar: CalendarDays,
  clock: Clock,
  cancel: CalendarX,
  card: CreditCard,
  age: UserCheck,
  noSmoking: CigaretteOff,
  pet: PawPrint,
  party: PartyPopper,
  location: MapPin,
  city: Building2,
  shield: ShieldCheck,
  check: Check,
} as const

export default function StayIcon({
  icon,
  size = 18,
  strokeWidth = 2,
}: {
  icon: StayFeatureIcon
  size?: number
  strokeWidth?: number
}) {
  const Icon = ICONS[icon] ?? Check
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />
}
