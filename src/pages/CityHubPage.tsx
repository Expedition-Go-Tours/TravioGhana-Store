import { Link, useParams } from 'react-router-dom'
import SEO, { SITE_URL } from '../components/SEO'
import Footer from '../components/Footer'
import EntityFaqSection from '../components/EntityFaqSection'
import OptimizedImage from '../components/shared/OptimizedImage'
import { useCityHub } from '../hooks/useCityHub'
import { buildCityHubFaqs, priceRangeLabel } from '../lib/entityContent'
import { buildCityHubSchema } from '../lib/entitySchema'
import {
  cityHubPath,
  isHubVerticalIndexable,
  type CityHub,
  type CityHubPlaceCard,
  type CityHubRestaurantCard,
  type CityHubTourCard,
  type CityHubVertical,
} from '../lib/cityHubs'
import './CityHubPage.css'

interface CityHubPageProps {
  vertical?: CityHubVertical
}

const VERTICAL_LABELS: Record<CityHubVertical, string> = {
  restaurants: 'Restaurants',
  places: 'Places to visit',
  tours: 'Tours and activities',
}

function durationLabel(minutes?: number | null): string | null {
  if (!minutes || minutes <= 0) return null
  if (minutes >= 1440) {
    const days = Math.round(minutes / 1440)
    return `${days} ${days === 1 ? 'day' : 'days'}`
  }
  const hours = Math.round(minutes / 60)
  return hours >= 1 ? `${hours} ${hours === 1 ? 'hour' : 'hours'}` : `${minutes} min`
}

function RestaurantHubCard({ item }: { item: CityHubRestaurantCard }) {
  const image = item.coverPhoto || item.photos[0] || null
  const meta = [item.cuisines.slice(0, 2).join(' · '), priceRangeLabel(item.priceBand), item.region]
    .filter(Boolean)
    .join(' · ')
  return (
    <Link className="city-hub-card" to={`/restaurants/${item.slug}`}>
      <div className="city-hub-card__media">
        {image && (
          <OptimizedImage
            src={image}
            alt={item.name}
            width={400}
            height={260}
            sizes="(max-width: 700px) 50vw, 25vw"
            className="city-hub-card__img"
          />
        )}
      </div>
      <div className="city-hub-card__body">
        <h3>{item.name}</h3>
        {meta && <p>{meta}</p>}
        {item.rating != null && item.reviewCount > 0 && (
          <p className="city-hub-card__rating">{item.rating.toFixed(1)} · {item.reviewCount} reviews</p>
        )}
      </div>
    </Link>
  )
}

function PlaceHubCard({ item }: { item: CityHubPlaceCard }) {
  const image = item.image || item.photos[0] || null
  const meta = [item.category, item.town || item.city].filter(Boolean).join(' · ')
  return (
    <Link className="city-hub-card" to={`/places/${item.slug}`}>
      <div className="city-hub-card__media">
        {image && (
          <OptimizedImage
            src={image}
            alt={item.name}
            width={400}
            height={260}
            sizes="(max-width: 700px) 50vw, 25vw"
            className="city-hub-card__img"
          />
        )}
      </div>
      <div className="city-hub-card__body">
        <h3>{item.name}</h3>
        {meta && <p>{meta}</p>}
        {item.tourCount > 0 && <p className="city-hub-card__rating">{item.tourCount} tours</p>}
      </div>
    </Link>
  )
}

function TourHubCard({ item }: { item: CityHubTourCard }) {
  const image = item.coverPhoto || item.image || null
  const meta = [
    item.city,
    item.startingPrice != null ? `From ${item.currency} ${item.startingPrice}` : null,
    durationLabel(item.durationMinutes),
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <Link className="city-hub-card" to={`/tour/${encodeURIComponent(item.id)}/${encodeURIComponent(item.slug)}`}>
      <div className="city-hub-card__media">
        {image && (
          <OptimizedImage
            src={image}
            alt={item.title}
            width={400}
            height={260}
            sizes="(max-width: 700px) 50vw, 25vw"
            className="city-hub-card__img"
          />
        )}
      </div>
      <div className="city-hub-card__body">
        <h3>{item.title}</h3>
        {meta && <p>{meta}</p>}
        {item.rating != null && item.reviewCount > 0 && (
          <p className="city-hub-card__rating">{item.rating.toFixed(1)} · {item.reviewCount} reviews</p>
        )}
      </div>
    </Link>
  )
}

function hubMeta(hub: CityHub, vertical?: CityHubVertical): { title: string; description: string } {
  const counts = hub.counts
  const title = !vertical
    ? `Things to Do in ${hub.city}, Ghana: Restaurants, Places & Tours`
    : vertical === 'restaurants'
      ? `Restaurants in ${hub.city}, Ghana`
      : vertical === 'places'
        ? `Places to Visit in ${hub.city}, Ghana`
        : `Tours and Activities in ${hub.city}, Ghana`
  const description = (!vertical
    ? `${hub.description || ''} Explore ${counts.restaurants} restaurants, ${counts.places} places to visit and ${counts.tours} tours in ${hub.city}, Ghana.`
    : `${hub.description || ''} Browse ${counts[vertical]} ${vertical} in ${hub.city}, Ghana, with reviews, hours and visitor details.`
  ).trim().slice(0, 155)
  return { title, description }
}

export default function CityHubPage({ vertical }: CityHubPageProps) {
  const { city = '' } = useParams()
  const { data: hub, isError, isPending } = useCityHub(city)

  if (isPending) {
    return (
      <div className="city-hub-page">
        <div className="city-hub-page__inner city-hub-page__loading" aria-busy="true">
          <p>Loading {city.replace(/-/g, ' ')}…</p>
        </div>
      </div>
    )
  }

  if (isError || !hub) {
    return (
      <div className="city-hub-page">
        <SEO
          title="City not found"
          robots="noindex, follow"
          description="We could not find that destination on Travio Ghana. Browse all Ghana tours, places and restaurants instead."
        />
        <main className="city-hub-page__inner city-hub-page__not-found">
          <h1>City not found</h1>
          <p>We could not find that destination. Browse all places or explore our Ghana travel guides.</p>
          <p>
            <Link to="/places">Places to visit</Link> · <Link to="/restaurants">Restaurants</Link> · <Link to="/tours">Tours</Link>
          </p>
        </main>
        <Footer />
      </div>
    )
  }

  const { title, description } = hubMeta(hub, vertical)
  const canonical = `${SITE_URL}${cityHubPath(hub.slug, vertical || null)}`
  const indexable = isHubVerticalIndexable(hub, vertical || null)
  const faqs = buildCityHubFaqs(
    { ...hub, blurb: hub.blurb, travelTip: hub.travelTip },
    { vertical: vertical || null },
  )

  const schemaItems = (() => {
    if (vertical === 'restaurants') {
      return hub.restaurants.map((item) => ({ name: item.name, url: `${SITE_URL}/restaurants/${item.slug}` }))
    }
    if (vertical === 'places') {
      return hub.places.map((item) => ({ name: item.name, url: `${SITE_URL}/places/${item.slug}` }))
    }
    if (vertical === 'tours') {
      return hub.tours.map((item) => ({
        name: item.title,
        url: `${SITE_URL}/tour/${encodeURIComponent(item.id)}/${encodeURIComponent(item.slug)}`,
      }))
    }
    return [
      ...hub.restaurants.slice(0, 3).map((item) => ({ name: item.name, url: `${SITE_URL}/restaurants/${item.slug}` })),
      ...hub.places.slice(0, 3).map((item) => ({ name: item.name, url: `${SITE_URL}/places/${item.slug}` })),
      ...hub.tours.slice(0, 3).map((item) => ({
        name: item.title,
        url: `${SITE_URL}/tour/${encodeURIComponent(item.id)}/${encodeURIComponent(item.slug)}`,
      })),
    ]
  })()

  const jsonLd = buildCityHubSchema({
    siteUrl: SITE_URL,
    hub: { slug: hub.slug, city: hub.city, region: hub.region, description },
    vertical: vertical || null,
    items: schemaItems,
    faqs,
  })

  const regionLabel = hub.region
    ? /region$/i.test(hub.region) ? hub.region : `${hub.region} Region`
    : null
  const verticalLinks = (['restaurants', 'places', 'tours'] as CityHubVertical[])
    .filter((key) => hub.counts[key] > 0)

  const renderOverview = () => (
    <>
      <section className="city-hub-section">
        <div className="city-hub-section__head">
          <h2>Restaurants in {hub.city}</h2>
          <Link to={cityHubPath(hub.slug, 'restaurants')}>See all restaurants in {hub.city}</Link>
        </div>
        <div className="city-hub-grid">
          {hub.restaurants.slice(0, 8).map((item) => <RestaurantHubCard key={item.id} item={item} />)}
        </div>
      </section>
      <section className="city-hub-section">
        <div className="city-hub-section__head">
          <h2>Places to visit in {hub.city}</h2>
          <Link to={cityHubPath(hub.slug, 'places')}>See all places in {hub.city}</Link>
        </div>
        <div className="city-hub-grid">
          {hub.places.slice(0, 8).map((item) => <PlaceHubCard key={item.id} item={item} />)}
        </div>
      </section>
      {hub.tours.length > 0 && (
        <section className="city-hub-section">
          <div className="city-hub-section__head">
            <h2>Tours and activities in {hub.city}</h2>
            <Link to={cityHubPath(hub.slug, 'tours')}>See all tours in {hub.city}</Link>
          </div>
          <div className="city-hub-grid">
            {hub.tours.slice(0, 8).map((item) => <TourHubCard key={item.id} item={item} />)}
          </div>
        </section>
      )}
    </>
  )

  const renderVertical = () => {
    if (vertical === 'restaurants') {
      return (
        <section className="city-hub-section">
          <div className="city-hub-grid">
            {hub.restaurants.map((item) => <RestaurantHubCard key={item.id} item={item} />)}
          </div>
        </section>
      )
    }
    if (vertical === 'places') {
      return (
        <section className="city-hub-section">
          <div className="city-hub-grid">
            {hub.places.map((item) => <PlaceHubCard key={item.id} item={item} />)}
          </div>
        </section>
      )
    }
    return (
      <section className="city-hub-section">
        <div className="city-hub-grid">
          {hub.tours.map((item) => <TourHubCard key={item.id} item={item} />)}
        </div>
      </section>
    )
  }

  return (
    <div className="city-hub-page">
      <SEO
        title={title}
        description={description}
        canonical={canonical}
        robots={indexable ? undefined : 'noindex, follow'}
        image={hub.restaurants[0]?.coverPhoto || hub.places[0]?.image || hub.tours[0]?.coverPhoto || undefined}
        jsonLd={jsonLd}
      />
      <main className="city-hub-page__inner">
        <nav className="city-hub-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">›</span>
          <Link to={cityHubPath(hub.slug)}>{hub.city}</Link>
          {vertical && (
            <>
              <span aria-hidden="true">›</span>
              <span>{VERTICAL_LABELS[vertical]}</span>
            </>
          )}
        </nav>

        <header className="city-hub-header">
          <h1>{vertical ? title.replace(/, Ghana$/, '') : `Things to do in ${hub.city}, Ghana`}</h1>
          <p className="city-hub-header__blurb">{hub.description}</p>
          <p className="city-hub-header__counts">
            {hub.counts.restaurants} restaurants · {hub.counts.places} places · {hub.counts.tours} tours
            {regionLabel ? ` in ${regionLabel}` : ''}
          </p>
        </header>

        <nav className="city-hub-nav" aria-label="City hubs">
          <Link className={!vertical ? 'is-active' : undefined} to={cityHubPath(hub.slug)}>
            All of {hub.city}
          </Link>
          {verticalLinks.map((key) => (
            <Link
              key={key}
              className={vertical === key ? 'is-active' : undefined}
              to={cityHubPath(hub.slug, key)}
            >
              {VERTICAL_LABELS[key]} ({hub.counts[key]})
            </Link>
          ))}
        </nav>

        {!vertical && hub.travelTip && (
          <p className="city-hub-tip"><strong>Getting around:</strong> {hub.travelTip}</p>
        )}

        {vertical ? renderVertical() : renderOverview()}

        <EntityFaqSection faqs={faqs} className="city-hub-section city-hub-faq" />

        <p className="city-hub-more">
          {vertical && <Link to={cityHubPath(hub.slug)}>← All of {hub.city}</Link>}
          {' '}
          <Link to="/places">All places in Ghana</Link> · <Link to="/restaurants">All restaurants</Link> · <Link to="/tours">All tours</Link>
        </p>
      </main>
      <Footer />
    </div>
  )
}
