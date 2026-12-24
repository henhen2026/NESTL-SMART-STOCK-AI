import Link from 'next/link'
import { Brand } from '@/components/brand'
import { ForecastChart } from '@/components/charts'
import { CountUpText } from '@/components/count-up'
import { Icon } from '@/components/icons'
import { LanguageSwitcher } from '@/components/language-switcher'
import { buildDemoDashboard, buildLandingPreviewSeries } from '@/lib/demo-data'
import { formatNumber } from '@/lib/format'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
import { getLocale } from '@/lib/i18n/server'

const HERO_VIDEO_ID = 'yGzNd62H8yU'
const HERO_VIDEO_SRC =
  `https://www.youtube-nocookie.com/embed/${HERO_VIDEO_ID}` +
  `?autoplay=1&mute=1&controls=0&loop=1&playlist=${HERO_VIDEO_ID}` +
  '&playsinline=1&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1&fs=0&cc_load_policy=0'

export default async function LandingPage() {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const l = t.landing

  const previewSeries = buildLandingPreviewSeries(locale)
  const nextForecast = previewSeries.find((p) => p.p50 !== null)
  const demo = buildDemoDashboard(locale)

  const positionCount = demo.inventory.length
  const skuCount = new Set(demo.inventory.map((i) => i.sku)).size
  const locationCount = new Set(demo.inventory.map((i) => i.locationId)).size
  const stats = l.stats.items.map((item, index) => ({
    tag: item.tag,
    value:
      index === 2
        ? interpolate(item.value, { positions: positionCount })
        : item.value,
    text:
      index === 2
        ? interpolate(item.text, { skus: skuCount, locations: locationCount })
        : item.text,
  }))

  return (
    <div className="landing">
      {/* ------------------------------------------------------------------ */}
      {/* Hero                                                               */}
      {/* ------------------------------------------------------------------ */}
      <section className="hero">
        <div className="hero-video" aria-hidden="true">
          <iframe
            src={HERO_VIDEO_SRC}
            title=""
            tabIndex={-1}
            loading="eager"
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
        <nav className="landing-nav" aria-label={l.navAria}>
          <Brand href="/" light />
          <div className="landing-nav-links">
            <a href="#dampak">{l.nav.impact}</a>
            <a href="#cara-kerja">{l.nav.how}</a>
            <a href="#pilot">{l.nav.pilot}</a>
            <Link href="/about">{l.nav.about}</Link>
          </div>
          <div className="landing-nav-cta">
            <LanguageSwitcher tone="dark" />
            <Link href="/login" className="btn btn-outline-light btn-sm">
              {l.login}
            </Link>
            <Link href="/login" className="btn btn-lime btn-sm">
              {l.tryDemo}
              <Icon name="arrowRight" size={15} />
            </Link>
          </div>
        </nav>

        <div className="hero-inner">
          <div>
            <span className="eyebrow eyebrow--light">{l.hero.eyebrow}</span>
            <h1 className="hero-title">
              {l.hero.titleBefore}
              <em>{l.hero.titleEm}</em>
              {l.hero.titleAfter}
            </h1>
            <p className="hero-lead">{l.hero.lead}</p>
            <div className="hero-actions">
              <Link href="/login" className="btn btn-lime btn-lg">
                {l.hero.ctaPrimary}
                <Icon name="arrowRight" size={17} />
              </Link>
              <a href="#cara-kerja" className="btn btn-outline-light btn-lg">
                {l.hero.ctaSecondary}
              </a>
            </div>
            <div className="hero-meta">
              {l.hero.meta.map((item) => (
                <span key={item}>
                  <Icon name="check" size={15} /> {item}
                </span>
              ))}
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-orbit" aria-hidden="true" />

            <div className="float-card float-card--alert">
              <span className="float-icon float-icon--red">
                <Icon name="warning" size={18} />
              </span>
              <div>
                <strong>{l.hero.alertTitle}</strong>
                <span>{l.hero.alertBody}</span>
              </div>
            </div>

            <div className="hero-card">
              <div className="hero-card-head">
                <div>
                  <div className="hero-card-title">{l.hero.chartTitle}</div>
                  <div className="card-sub">{l.hero.chartSub}</div>
                </div>
                <span className="badge badge--healthy">
                  <span className="dot" />
                  {l.hero.sampleData}
                </span>
              </div>
              <div className="hero-card-value">
                <strong>{nextForecast?.p50 ? formatNumber(nextForecast.p50, locale) : '—'}</strong>
                <span className="muted">{l.hero.chartUnit}</span>
              </div>
              <div style={{ marginTop: 12 }}>
                <ForecastChart
                  series={previewSeries}
                  height={248}
                  showPromo
                  ariaLabel={l.hero.chartAria}
                  locale={locale}
                />
              </div>
            </div>

            <div className="float-card float-card--ok">
              <span className="float-icon float-icon--green">
                <Icon name="check" size={18} />
              </span>
              <div>
                <strong>{l.hero.okTitle}</strong>
                <span>{interpolate(l.hero.okBody, { count: demo.recommendations.length })}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Stat band                                                          */}
      {/* ------------------------------------------------------------------ */}
      <div className="stat-band">
        <div className="stat-band-inner">
          {stats.map((stat) => (
            <div className="stat" key={stat.tag}>
              <span className="stat-tag">{stat.tag}</span>
              <strong>
                <CountUpText value={stat.value} locale={locale} />
              </strong>
              <span>{stat.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Dampak                                                             */}
      {/* ------------------------------------------------------------------ */}
      <section className="section" id="dampak">
        <div className="section-head">
          <div>
            <span className="eyebrow">{l.impact.eyebrow}</span>
            <h2 className="section-title">
              {l.impact.titleBefore}
              <em>{l.impact.titleEm}</em>
              {l.impact.titleAfter}
            </h2>
          </div>
          <p className="section-desc">{l.impact.desc}</p>
        </div>

        <div className="problem-grid">
          {l.impact.items.map((item) => (
            <article className="problem-card impact-card" key={item.title}>
              <span className="num">{item.tag}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <span className="metric">{item.metric}</span>
            </article>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Cara kerja                                                         */}
      {/* ------------------------------------------------------------------ */}
      <section className="section" id="cara-kerja">
        <div className="section-head">
          <div>
            <span className="eyebrow">{l.how.eyebrow}</span>
            <h2 className="section-title">
              {l.how.titleBefore}
              <em>{l.how.titleEm}</em>
              {l.how.titleAfter}
            </h2>
          </div>
          <p className="section-desc">{l.how.desc}</p>
        </div>

        <div className="loop-grid loop-grid--3">
          {l.how.items.map((step) => (
            <div className="loop-step" key={step.no}>
              <div className="step-no">{step.no}</div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
              <span className="step-tag">{step.tag}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Pilot                                                              */}
      {/* ------------------------------------------------------------------ */}
      <section className="section" id="pilot">
        <div className="section-head">
          <div>
            <span className="eyebrow">{l.pilot.eyebrow}</span>
            <h2 className="section-title">
              {l.pilot.titleBefore}
              <em>{l.pilot.titleEm}</em>
              {l.pilot.titleAfter}
            </h2>
          </div>
          <p className="section-desc">{l.pilot.desc}</p>
        </div>

        <div className="roadmap-grid">
          {l.pilot.items.map((phase) => (
            <div className="roadmap-card" key={phase.phase}>
              <span>{phase.phase}</span>
              <h3>{phase.title}</h3>
              <p>{phase.body}</p>
              <small>{phase.output}</small>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* CTA                                                                */}
      {/* ------------------------------------------------------------------ */}
      <section className="cta-band">
        <div className="cta-inner">
          <div>
            <span className="eyebrow eyebrow--light">{l.cta.eyebrow}</span>
            <h2 style={{ marginTop: 16 }}>
              {l.cta.titleBefore}
              <em>{l.cta.titleEm}</em>
              {l.cta.titleAfter}
            </h2>
            <p>{l.cta.desc}</p>
          </div>
          <div className="cta-actions">
            <Link href="/login" className="btn btn-lime btn-lg btn-block">
              {l.cta.primary}
              <Icon name="arrowRight" size={17} />
            </Link>
            <Link href="/login?next=/dashboard/planner" className="btn btn-outline-light btn-lg btn-block">
              {l.cta.secondary}
            </Link>
            <span style={{ fontSize: 12, color: 'rgba(246,242,233,0.55)', textAlign: 'center' }}>
              {l.cta.note}
            </span>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Footer                                                             */}
      {/* ------------------------------------------------------------------ */}
      <footer className="site-footer">
        <div>
          <Brand href="/" compact />
          <p style={{ marginTop: 14 }}>{l.footer.text}</p>
        </div>
        <div className="footer-links">
          <Link href="/login">{l.footer.login}</Link>
          <Link href="/login?next=/dashboard">{l.footer.dashboard}</Link>
          <Link href="/about">{l.footer.about}</Link>
        </div>
      </footer>
    </div>
  )
}
