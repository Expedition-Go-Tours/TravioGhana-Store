import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { DayPicker } from 'react-day-picker'

import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import './calendar.css'

export type CalendarProps = React.ComponentProps<typeof DayPicker>

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  components,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn('p-3', className)}
      classNames={{
        months: 'stay-calendar__months relative flex flex-col gap-4 sm:flex-row',
        month: 'stay-calendar__month space-y-4',
        month_caption: 'flex items-center justify-center pt-1',
        caption_label: 'text-sm font-medium',
        nav: 'absolute inset-x-1 top-1 flex items-center justify-between',
        button_previous: cn(
          buttonVariants({ variant: 'outline' }),
          'h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100',
        ),
        button_next: cn(
          buttonVariants({ variant: 'outline' }),
          'h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100',
        ),
        month_grid: 'w-full border-collapse space-y-1',
        weekdays: 'stay-calendar__weekdays flex',
        weekday: 'stay-calendar__weekday w-9 rounded-md text-center text-[0.8rem] font-normal text-muted-foreground',
        week: 'stay-calendar__week mt-2 flex w-full',
        day: 'stay-calendar__day relative h-9 w-9 p-0 text-center text-sm focus-within:relative focus-within:z-20',
        day_button: cn(
          buttonVariants({ variant: 'ghost' }),
          'stay-calendar__day-button h-9 w-9 p-0 font-normal aria-selected:opacity-100',
        ),
        selected: 'bg-primary text-primary-foreground',
        range_start: 'stay-calendar__range-start rounded-l-md bg-primary text-primary-foreground',
        range_middle: 'stay-calendar__range-middle bg-primary text-primary-foreground',
        range_end: 'stay-calendar__range-end rounded-r-md bg-primary text-primary-foreground',
        today: 'rounded-md bg-accent text-accent-foreground',
        outside: 'text-muted-foreground opacity-50',
        disabled: 'text-muted-foreground opacity-50',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          ),
        ...components,
      }}
      {...props}
    />
  )
}

export { Calendar }
