import { useCurrency } from '../contexts/CurrencyContext'

interface FormattedPriceProps {
  usdPrice: number
  className?: string
}

export default function FormattedPrice({ usdPrice, className }: FormattedPriceProps) {
  const { formatPrice } = useCurrency()
  return <span className={className}>{formatPrice(usdPrice)}</span>
}
