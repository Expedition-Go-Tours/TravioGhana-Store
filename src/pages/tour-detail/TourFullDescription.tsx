import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import './TourFullDescription.css'

interface TourFullDescriptionProps {
  /** The rendered description body (see DetailsSection.buildAboutContent). */
  body: ReactNode
  /** Long descriptions start clamped with a fade and a "See more" toggle. */
  collapsible: boolean
}

/**
 * The tour's long-form description, rendered as the first row of the Key info
 * tab. Long copy is clamped to 150px with a fade until the reader expands it,
 * so it doesn't push the rest of the key information off the tab.
 */
export default function TourFullDescription({ body, collapsible }: TourFullDescriptionProps) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="tour-full-description">
      <motion.div
        className="tour-full-description-clip"
        initial={false}
        animate={{ height: collapsible && !expanded ? 150 : 'auto' }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        style={{ overflow: 'hidden' }}
      >
        {body}
        {collapsible && !expanded && <div className="tour-full-description-fade" />}
      </motion.div>
      {collapsible && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="tour-full-description-toggle"
        >
          {expanded ? t('tourDetail.seeLess') : t('tourDetail.seeMore')}
        </button>
      )}
    </div>
  )
}
