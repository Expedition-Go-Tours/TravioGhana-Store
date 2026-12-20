import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import SEO from '../../components/SEO'
import { StarRatingInput } from '../../components/StarRating'
import { useAuthContext } from '../../context/AuthContext'
import { useAuthUser } from '../../hooks/useAuthUser'
import { usePlaceDetail, type PlaceDetail } from '../../hooks/usePlaces'
import {
  COMPANION_LABELS,
  useCreatePlaceReview,
  useMyPlaceReview,
  useReplacePlaceReview,
  useUploadPlaceReviewPhotos,
  type AuthorPlaceReview,
  type PlaceReviewInput,
} from '../../hooks/usePlaceReviews'
import '../restaurants/RestaurantReviewFormPage.css'

const COMPANIONS = ['SOLO', 'COUPLES', 'FAMILY', 'FRIENDS', 'BUSINESS'] as const
const MAX_PHOTOS = 5
const MIN_BODY = 20
const MAX_BODY = 3000

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7)
}

function monthToDate(month: string): string {
  return `${month || currentMonth()}-01`
}

interface ReviewDraft {
  rating: number
  title: string
  body: string
  visitMonth: string
  companions: string[]
  sceneryRating: number
  historyRating: number
  valueRating: number
}

function readDraft(key: string): Partial<ReviewDraft> {
  if (typeof window === 'undefined') return {}
  try {
    return JSON.parse(window.localStorage.getItem(key) || '{}') as Partial<ReviewDraft>
  } catch {
    return {}
  }
}

interface FormBodyProps {
  slug: string
  reviewId?: string
  isEdit: boolean
  place: PlaceDetail['place'] | undefined
  initial: AuthorPlaceReview | undefined
}

/**
 * The form body is keyed by the review identity, so a loaded correction seeds
 * the fields through props instead of a setState cascade in an effect.
 */
function PlaceReviewFormBody({ slug, reviewId, isEdit, place, initial }: FormBodyProps) {
  const navigate = useNavigate()
  const upload = useUploadPlaceReviewPhotos(slug)
  const create = useCreatePlaceReview(slug)
  const replace = useReplacePlaceReview(slug, reviewId || '')

  const draftKey = `travio:place-review:${slug}`
  const [draft] = useState<Partial<ReviewDraft>>(() => (initial ? {} : readDraft(draftKey)))

  const [rating, setRating] = useState(initial?.rating ?? draft.rating ?? 0)
  const [title, setTitle] = useState(initial?.title ?? draft.title ?? '')
  const [body, setBody] = useState(initial?.body ?? draft.body ?? '')
  const [visitMonth, setVisitMonth] = useState(
    initial?.visitedAt ? initial.visitedAt.slice(0, 7) : draft.visitMonth ?? currentMonth(),
  )
  const [companions, setCompanions] = useState<string[]>(initial?.companions ?? draft.companions ?? [])
  const [sceneryRating, setSceneryRating] = useState(initial?.sceneryRating ?? draft.sceneryRating ?? 0)
  const [historyRating, setHistoryRating] = useState(initial?.historyRating ?? draft.historyRating ?? 0)
  const [valueRating, setValueRating] = useState(initial?.valueRating ?? draft.valueRating ?? 0)
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? [])
  const [files, setFiles] = useState<File[]>([])
  const [certified, setCertified] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draftSaved, setDraftSaved] = useState(false)

  // Persist a draft while typing (create mode only), debounced.
  useEffect(() => {
    if (isEdit) return
    const handle = window.setTimeout(() => {
      const next: ReviewDraft = {
        rating,
        title,
        body,
        visitMonth,
        companions,
        sceneryRating,
        historyRating,
        valueRating,
      }
      try {
        window.localStorage.setItem(draftKey, JSON.stringify(next))
        setDraftSaved(true)
      } catch {
        /* storage full/quota — silently skip */
      }
    }, 500)
    return () => window.clearTimeout(handle)
  }, [isEdit, draftKey, rating, title, body, visitMonth, companions, sceneryRating, historyRating, valueRating])

  const totalPhotos = useMemo(() => photos.length + files.length, [photos, files])

  const addFiles = (selected: FileList | null) => {
    if (!selected) return
    const next = Array.from(selected).filter((file) => file.type.startsWith('image/'))
    setFiles((current) => [...current, ...next].slice(0, MAX_PHOTOS - photos.length))
  }

  const toggleCompanion = (value: string) => {
    setCompanions((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value],
    )
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!rating) {
      setError('Pick an overall rating first.')
      return
    }
    if (body.trim().length < MIN_BODY) {
      setError(`Write at least ${MIN_BODY} characters.`)
      return
    }
    if (!certified) {
      setError('Please confirm this review is based on your own experience.')
      return
    }

    try {
      const uploaded = files.length > 0 ? await upload.mutateAsync(files) : []
      const merged = [...new Set([...photos, ...uploaded])].slice(0, MAX_PHOTOS)
      const payload: PlaceReviewInput = {
        rating,
        title: title.trim() || undefined,
        body: body.trim(),
        companions,
        photos: merged.length > 0 ? merged : undefined,
        sceneryRating: sceneryRating || undefined,
        historyRating: historyRating || undefined,
        valueRating: valueRating || undefined,
      }

      if (isEdit) {
        await replace.mutateAsync(payload)
      } else {
        await create.mutateAsync({ ...payload, visitedAt: monthToDate(visitMonth) })
      }
      try {
        window.localStorage.removeItem(draftKey)
      } catch {
        /* ignore */
      }
      navigate(`/places/${slug}?review=submitted`, { replace: true })
    } catch (err) {
      setError((err as Error).message || 'The review could not be submitted.')
    }
  }

  return (
    <div className="rvf-layout">
      <aside className="rvf-intro">
        <h1>{isEdit ? 'Correct your review' : `Review ${place?.name || 'this place'}`}</h1>
        <div className="rvf-venue-card">
          {place?.heroImage ? (
            <img src={place.heroImage} alt="" aria-hidden="true" />
          ) : (
            <div className="rvf-venue-card__placeholder" aria-hidden="true" />
          )}
          <strong>{place?.name || 'This place'}</strong>
          <span>{place?.town || place?.region || 'Ghana'}</span>
        </div>
        {isEdit && (
          <p className="rvf-notice">
            A correction archives the old version and returns the replacement to moderation.
          </p>
        )}
      </aside>

      <form className="rvf-form" onSubmit={submit}>
        <section className="rvf-block">
          <div className="rvf-block__head">
            <h2>Your rating</h2>
          </div>
          <StarRatingInput label="Your overall rating" value={rating} onChange={setRating} />
        </section>

        <section className="rvf-block">
          <div className="rvf-block__head">
            <h2>When did you visit?</h2>
          </div>
          <input
            type="month"
            className="rvf-text-input"
            value={visitMonth}
            max={currentMonth()}
            onChange={(event) => setVisitMonth(event.target.value)}
            disabled={isEdit}
          />
          <p className="rvf-hint">
            {isEdit
              ? 'The visit date is locked while correcting a review.'
              : 'Verified visits use your booking date automatically.'}
          </p>
        </section>

        <section className="rvf-block">
          <div className="rvf-block__head">
            <h2>Who did you go with?</h2>
          </div>
          <div className="rvf-pills">
            {COMPANIONS.map((option) => (
              <button
                key={option}
                type="button"
                className={`rvf-pill-input${companions.includes(option) ? ' is-selected' : ''}`}
                aria-pressed={companions.includes(option)}
                onClick={() => toggleCompanion(option)}
              >
                {COMPANION_LABELS[option]}
              </button>
            ))}
          </div>
        </section>

        <section className="rvf-block">
          <div className="rvf-block__head">
            <h2>Your review</h2>
          </div>
          <textarea
            className="rvf-textarea"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            minLength={MIN_BODY}
            maxLength={MAX_BODY}
            rows={7}
            placeholder="What stood out? The views, the guides, the timing — details help the next traveller."
          />
          <p className="rvf-textarea-meta">
            {body.length} / {MAX_BODY} · min {MIN_BODY}
          </p>
          <input
            type="text"
            className="rvf-text-input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            minLength={3}
            maxLength={120}
            placeholder="Add a headline (optional)"
          />
        </section>

        <details className="rvf-details">
          <summary>Rate the details (optional)</summary>
          <div className="rvf-details__grid">
            <div className="rvf-detail-rating">
              <span>Scenery</span>
              <StarRatingInput
                label="Scenery rating"
                value={sceneryRating}
                onChange={setSceneryRating}
                compact
              />
            </div>
            <div className="rvf-detail-rating">
              <span>History &amp; culture</span>
              <StarRatingInput
                label="History and culture rating"
                value={historyRating}
                onChange={setHistoryRating}
                compact
              />
            </div>
            <div className="rvf-detail-rating">
              <span>Value</span>
              <StarRatingInput label="Value rating" value={valueRating} onChange={setValueRating} compact />
            </div>
          </div>
        </details>

        <section className="rvf-block">
          <div className="rvf-block__head">
            <h2>Photos (optional)</h2>
            <span>
              {totalPhotos}/{MAX_PHOTOS}
            </span>
          </div>
          <div className="rvf-photos">
            {photos.map((photo) => (
              <span className="rvf-photo" key={photo}>
                <img src={photo} alt="" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setPhotos((current) => current.filter((item) => item !== photo))}
                  aria-label="Remove photo"
                >
                  ×
                </button>
              </span>
            ))}
            {files.map((file, index) => (
              <span className="rvf-photo rvf-photo--file" key={`${file.name}-${index}`}>
                <img src={URL.createObjectURL(file)} alt="" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                  aria-label="Remove photo"
                >
                  ×
                </button>
              </span>
            ))}
            {totalPhotos < MAX_PHOTOS && (
              <label className="rvf-photo-drop">
                <input type="file" accept="image/*" multiple onChange={(event) => addFiles(event.target.files)} />
                Add photos
              </label>
            )}
          </div>
          <p className="rvf-photo-guidelines">Up to {MAX_PHOTOS} photos. They appear once moderators clear them.</p>
        </section>

        <label className="rvf-certify">
          <input type="checkbox" checked={certified} onChange={(event) => setCertified(event.target.checked)} />
          I certify this review is based on my own visit and reflects my honest experience.
        </label>

        {error && (
          <p className="rvf-hint" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="rvf-submit" disabled={create.isPending || replace.isPending || upload.isPending}>
          {isEdit ? 'Save changes' : 'Continue'}
        </button>
        {!isEdit && <p className="rvf-hint">{draftSaved ? 'Draft saved locally.' : ''}</p>}
      </form>
    </div>
  )
}

export default function PlaceReviewFormPage() {
  const { slug = '', reviewId } = useParams()
  const user = useAuthUser()
  const { promptSignIn } = useAuthContext()
  const isEdit = Boolean(reviewId)
  const returnPath = reviewId ? `/places/${slug}/reviews/${reviewId}/edit` : `/places/${slug}/review`

  const placeQuery = usePlaceDetail(slug)
  const existing = useMyPlaceReview(slug, reviewId, Boolean(reviewId && user))
  const place = placeQuery.data?.place
  const seo = (
    <SEO
      title={`${isEdit ? 'Edit' : 'Write'} a review${place?.name ? ` — ${place.name}` : ''}`}
      robots="noindex"
    />
  )

  if (!user) {
    return (
      <>
        {seo}
        <main className="rvf-page">
          <div className="rvf-page-shell">
            <div className="rvf-state rvf-state--gate">
              <h1>Sign in to review this place</h1>
              <p>Reviews are tied to real travellers so the rating stays honest.</p>
              <button type="button" onClick={() => promptSignIn(returnPath)}>
                Sign in
              </button>
            </div>
          </div>
        </main>
      </>
    )
  }

  return (
    <>
      {seo}
      <main className="rvf-page">
        <div className="rvf-page-shell">
          <Link className="rvf-hint" to={`/places/${slug}`}>
            ← Back to {place?.name || 'the place'}
          </Link>
          <PlaceReviewFormBody
            key={`${slug}:${reviewId || 'new'}:${existing.data?.id || 'seed'}`}
            slug={slug}
            reviewId={reviewId}
            isEdit={isEdit}
            place={place}
            initial={existing.data}
          />
        </div>
      </main>
    </>
  )
}
