import { motion } from 'framer-motion'
import { CreditCard } from 'lucide-react'
import paypalMark from '../../assets/icons/paypal2.svg'
import paypalWordmark from '../../assets/payments/paypal-wordmark.svg'
import visaLogo from '../../assets/payments/visa-mark.svg'
import mastercardLogo from '../../assets/payments/mastercard-mark.svg'
import amexLogo from '../../assets/payments/amex-mark.svg'
import discoverLogo from '../../assets/payments/discover-mark.svg'
import type { PaymentMethod } from '../../lib/paymentSelection'

export interface PaymentMethodPickerProps {
  value: PaymentMethod
  onChange: (method: PaymentMethod) => void
  cardAvailable?: boolean
  paypalAvailable?: boolean
  name?: string
  disabled?: boolean
  className?: string
}

/**
 * Radio-card payment method selector shared by tour/attraction bookings and
 * Stays payments so Card and PayPal use the same UI everywhere.
 */
export default function PaymentMethodPicker({
  value,
  onChange,
  cardAvailable = true,
  paypalAvailable = true,
  name = 'paymentMethod',
  disabled = false,
  className = '',
}: PaymentMethodPickerProps) {
  const interactive = disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
  const cardSelected = value === 'card' && cardAvailable
  const paypalSelected = value === 'paypal' && paypalAvailable

  return (
    <div className={`space-y-2 ${className}`.trim()}>
      {cardAvailable && (
      <label
        className={`flex ${interactive} items-center gap-2.5 rounded-xl border p-3.5 transition-all sm:gap-3 sm:p-4 ${
          cardSelected
            ? 'border-emerald-300 bg-emerald-50/30 shadow-sm'
            : 'border-slate-200/60 bg-white hover:border-slate-300'
        }`}
      >
        <div
          className={`grid size-6 shrink-0 place-items-center rounded-full border-2 transition ${
            cardSelected ? 'border-emerald-500' : 'border-slate-300'
          }`}
        >
          {cardSelected && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="size-3 rounded-full bg-emerald-500"
            />
          )}
        </div>
        <CreditCard
          className={`size-7 shrink-0 ${cardSelected ? 'text-slate-700' : 'text-slate-400'}`}
          strokeWidth={1.75}
        />
        <div className="min-w-0 flex-1">
          {/* Unselected options are muted, so a row only reads as "active"
              when it actually is. */}
          <span className={`text-base font-semibold ${cardSelected ? 'text-slate-900' : 'text-slate-500'}`}>
            Credit or Debit Card
          </span>
          <p className="text-[13px] leading-snug text-slate-400">Powered by Stripe</p>
        </div>
        <span className="ml-2 hidden shrink-0 items-center gap-1 xl:flex">
          <img src={visaLogo} alt="Visa" className="h-[12px] w-auto" />
          <img src={mastercardLogo} alt="Mastercard" className="h-[12px] w-auto" />
          <img src={amexLogo} alt="American Express" className="h-[12px] w-auto" />
          <img src={discoverLogo} alt="Discover" className="h-[12px] w-auto" />
        </span>
        <input
          type="radio"
          name={name}
          className="sr-only"
          checked={cardSelected}
          disabled={disabled}
          onChange={() => {
            if (!disabled) onChange('card')
          }}
        />
      </label>
      )}

      {paypalAvailable && (
        <label
          className={`flex ${interactive} items-center gap-2.5 rounded-xl border p-3.5 transition-all sm:gap-3 sm:p-4 ${
            paypalSelected
              ? 'border-emerald-300 bg-emerald-50/30 shadow-sm'
              : 'border-slate-200/60 bg-white hover:border-slate-300'
          }`}
        >
          <div
            className={`grid size-6 shrink-0 place-items-center rounded-full border-2 transition ${
              paypalSelected ? 'border-emerald-500' : 'border-slate-300'
            }`}
          >
            {paypalSelected && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="size-3 rounded-full bg-emerald-500"
              />
            )}
          </div>
          <img src={paypalMark} alt="" aria-hidden="true" className="size-9 shrink-0" />
          <div className="min-w-0 flex-1">
            <span className={`text-base font-semibold ${paypalSelected ? 'text-slate-900' : 'text-slate-500'}`}>
              PayPal
            </span>
            <p className="text-[13px] leading-snug text-slate-400">
              Pay securely with your PayPal account
            </p>
          </div>
          <img src={paypalWordmark} alt="PayPal" className="hidden h-6 w-auto shrink-0 sm:block" />
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={paypalSelected}
            disabled={disabled}
            // Method only: choosing PayPal must not deselect "Pay now",
            // because PayPal *is* the pay-now option.
            onChange={() => {
              if (!disabled) onChange('paypal')
            }}
          />
        </label>
      )}
    </div>
  )
}
