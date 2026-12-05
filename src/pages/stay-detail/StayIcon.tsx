import {
  BedDouble,
  CalendarDays,
  Car,
  Check,
  CreditCard,
  Dumbbell,
  MapPin,
  Mountain,
  Plane,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Users,
  Utensils,
  Waves,
  Wifi,
} from 'lucide-react'
import type { StayFeatureIcon } from '../../lib/stayDetail'

const ICONS = {
  pool: Waves,
  spa: Sparkles,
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
  card: CreditCard,
  location: MapPin,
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
