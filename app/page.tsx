import Link from 'next/link'
import { Brand, BrandMark } from '@/components/brand'
import { ForecastChart } from '@/components/charts'
import { CountUpText } from '@/components/count-up'
import { Icon, type IconName } from '@/components/icons'
import { LanguageSwitcher } from '@/components/language-switcher'
import { buildDemoDashboard, buildLandingPreviewSeries } from '@/lib/demo-data'
import { formatNumber } from '@/lib/format'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
import { getLocale } from '@/lib/i18n/server'

const HERO_VIDEO_ID = 'h9yOEoJ5XpA'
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

  const previewNav: Array<{ label: string; icon: IconName; active?: boolean }> = [
    { label: t.shell.nav.controlTower, icon: 'dashboard', active: true },
    { label: t.shell.nav.forecast, icon: 'forecast' },
    { label: t.shell.nav.inventory, icon: 'inventory' },
    { label: t.shell.nav.planner, icon: 'planner' },
    { label: t.shell.nav.alerts, icon: 'alerts' },
    { label: t.shell.nav.manage, icon: 'layers' },
  ]

  return (
    <div className="lp">
      {/* ------------------------------------------------------------------ */}
      {/* Hero                                                               */}
      {/* ------------------------------------------------------------------ */}
      <section className="lp-hero">
        <div className="lp-hero-media" aria-hidden="true">
          <iframe
            src={HERO_VIDEO_SRC}
            title=""
            tabIndex={-1}
            loading="eager"
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
        <div className="lp-hero-shade" aria-hidden="true" />

        <div className="lp-topbar">
          <nav className="lp-nav-pill" aria-label={l.navAria}>
            <Brand href="/" light />
            <div className="lp-nav-links">
              <a href="#dampak">{l.nav.impact}</a>
              <a href="#cara-kerja">{l.nav.how}</a>
              <a href="#pilot">{l.nav.pilot}</a>
              <Link href="/about">{l.nav.about}</Link>
            </div>
          </nav>
          <div className="lp-top-actions">
            <LanguageSwitcher tone="dark" />
            <Link href="/login" className="lp-nav-cta lp-nav-cta--ghost">
              {l.login}
            </Link>
            <Link href="/login" className="lp-nav-cta">
              {l.tryDemo}
              <Icon name="arrowRight" size={15} />
            </Link>
          </div>
        </div>

        <div className="lp-hero-inner">
          <span className="lp-hero-eyebrow">{l.hero.eyebrow}</span>
          <h1 className="lp-hero-title">
            {l.hero.titleBefore}
            <em>{l.hero.titleEm}</em>
            {l.hero.titleAfter}
          </h1>
          <p className="lp-hero-lead">{l.hero.lead}</p>
          <div className="lp-hero-actions">
            <Link href="/login" className="lp-btn-glass lp-btn-lg">
              {l.hero.ctaPrimary}
              <Icon name="arrowRight" size={17} />
            </Link>
            <a href="#cara-kerja" className="lp-btn-ghost lp-btn-lg">
              {l.hero.ctaSecondary}
            </a>
          </div>
          <div className="lp-hero-meta">
            {l.hero.meta.map((item) => (
              <span key={item}>
                <Icon name="check" size={14} /> {item}
              </span>
            ))}
          </div>
        </div>

        <div className="lp-preview-wrap">
          <div className="lp-preview">
            <aside className="lp-preview-side" aria-hidden="true">
              <div className="lp-preview-brand">
                <BrandMark size={28} />
                <span>{t.shell.workspace}</span>
              </div>
              <ul className="lp-preview-nav">
                {previewNav.map((item) => (
                  <li key={item.label} className={item.active ? 'is-active' : undefined}>
                    <Icon name={item.icon} size={14} />
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
              <div className="lp-preview-side-foot">
                <span className="dot" />
                {l.hero.sampleData}
              </div>
            </aside>

            <div className="lp-preview-main">
              <div className="lp-preview-top">
                <div>
                  <strong>{t.shell.nav.controlTower}</strong>
                  <span>{l.hero.eyebrow}</span>
                </div>
                <span className="lp-preview-pill">
                  <span className="dot" />
                  {l.hero.sampleData}
                </span>
              </div>

              <div className="lp-preview-kpis">
                {stats.map((stat) => (
                  <div className="lp-kpi" key={stat.tag}>
                    <span>{stat.tag}</span>
                    <strong>{stat.value}</strong>
                    <small>{stat.text}</small>
                  </div>
                ))}
              </div>

              <div className="lp-preview-chart">
                <div className="lp-preview-chart-head">
                  <div>
                    <strong>{l.hero.chartTitle}</strong>
                    <span>{l.hero.chartSub}</span>
                  </div>
                  <div className="lp-preview-value">
                    <strong>{nextForecast?.p50 ? formatNumber(nextForecast.p50, locale) : '—'}</strong>
                    <span>{l.hero.chartUnit}</span>
                  </div>
                </div>
                <ForecastChart
                  series={previewSeries}
                  height={206}
                  showPromo
                  ariaLabel={l.hero.chartAria}
                  locale={locale}
                />
              </div>
            </div>
          </div>

          <div className="lp-float lp-float--alert">
            <span className="lp-float-icon lp-float-icon--red">
              <Icon name="warning" size={17} />
            </span>
            <div>
              <strong>{l.hero.alertTitle}</strong>
              <span>{l.hero.alertBody}</span>
            </div>
          </div>

          <div className="lp-float lp-float--ok">
            <span className="lp-float-icon lp-float-icon--green">
              <Icon name="check" size={17} />
            </span>
            <div>
              <strong>{l.hero.okTitle}</strong>
              <span>{interpolate(l.hero.okBody, { count: demo.recommendations.length })}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Stat band                                                          */}
      {/* ------------------------------------------------------------------ */}
      <section className="lp-stats" aria-label={l.stats.items[0].tag}>
        <div className="lp-stats-grid">
          {stats.map((stat) => (
            <div className="lp-stat" key={stat.tag}>
              <span className="lp-stat-tag">{stat.tag}</span>
              <strong>
                <CountUpText value={stat.value} locale={locale} />
              </strong>
              <span className="lp-stat-text">{stat.text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Dampak                                                             */}
      {/* ------------------------------------------------------------------ */}
      <section className="lp-section" id="dampak">
        <div className="lp-section-head">
          <div>
            <span className="lp-eyebrow">{l.impact.eyebrow}</span>
            <h2 className="lp-title">
              {l.impact.titleBefore}
              <em>{l.impact.titleEm}</em>
              {l.impact.titleAfter}
            </h2>
          </div>
          <p className="lp-desc">{l.impact.desc}</p>
        </div>

        <div className="lp-impact-grid">
          {l.impact.items.map((item, index) => (
            <article
              className={`lp-impact-card${index === 1 ? ' is-dark' : ''}`}
              key={item.title}
            >
              <div className="lp-card-top">
                <span className="lp-tag">{item.tag}</span>
                <span className="lp-num">{String(index + 1).padStart(2, '0')}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <span className="lp-metric">{item.metric}</span>
            </article>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Cara kerja                                                         */}
      {/* ------------------------------------------------------------------ */}
      <section className="lp-how" id="cara-kerja">
        <div className="lp-how-inner">
          <div className="lp-section-head">
            <div>
              <span className="lp-eyebrow">{l.how.eyebrow}</span>
              <h2 className="lp-title">
                {l.how.titleBefore}
                <em>{l.how.titleEm}</em>
                {l.how.titleAfter}
              </h2>
            </div>
            <p className="lp-desc">{l.how.desc}</p>
          </div>

          <div className="lp-steps">
            {l.how.items.map((step) => (
              <article className="lp-step" key={step.no}>
                <div className="lp-step-no">{step.no}</div>
                <div className="lp-step-body">
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                  <span className="lp-step-tag">{step.tag}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Pilot                                                              */}
      {/* ------------------------------------------------------------------ */}
      <section className="lp-section" id="pilot">
        <div className="lp-section-head">
          <div>
            <span className="lp-eyebrow">{l.pilot.eyebrow}</span>
            <h2 className="lp-title">
              {l.pilot.titleBefore}
              <em>{l.pilot.titleEm}</em>
              {l.pilot.titleAfter}
            </h2>
          </div>
          <p className="lp-desc">{l.pilot.desc}</p>
        </div>

        <div className="lp-timeline">
          {l.pilot.items.map((phase, index) => (
            <article
              className={`lp-phase${index === l.pilot.items.length - 1 ? ' is-dark' : ''}`}
              key={phase.phase}
            >
              <span className="lp-phase-badge">{phase.phase}</span>
              <h3>{phase.title}</h3>
              <p>{phase.body}</p>
              <small>{phase.output}</small>
            </article>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* CTA                                                                */}
      {/* ------------------------------------------------------------------ */}
      <section className="lp-cta">
        <div className="lp-cta-inner">
          <span className="lp-eyebrow lp-eyebrow--light">{l.cta.eyebrow}</span>
          <h2 className="lp-cta-title">
            {l.cta.titleBefore}
            <em>{l.cta.titleEm}</em>
            {l.cta.titleAfter}
          </h2>
          <p className="lp-cta-desc">{l.cta.desc}</p>
          <div className="lp-cta-actions">
            <Link href="/login" className="lp-btn-glass lp-btn-lg">
              {l.cta.primary}
              <Icon name="arrowRight" size={17} />
            </Link>
            <Link href="/login?next=/dashboard/planner" className="lp-btn-ghost lp-btn-lg">
              {l.cta.secondary}
            </Link>
          </div>
          <span className="lp-cta-note">{l.cta.note}</span>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Footer                                                             */}
      {/* ------------------------------------------------------------------ */}
      <footer className="lp-footer">
        <div className="lp-footer-top">
          <Brand href="/" compact />
          <div className="lp-footer-links">
            <Link href="/login">{l.footer.login}</Link>
            <Link href="/login?next=/dashboard">{l.footer.dashboard}</Link>
            <Link href="/about">{l.footer.about}</Link>
          </div>
        </div>
        <p>{l.footer.text}</p>
      </footer>
    </div>
  )
}
