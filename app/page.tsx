import Link from 'next/link'
import { Brand } from '@/components/brand'
import { ForecastChart } from '@/components/charts'
import { Icon, type IconName } from '@/components/icons'
import { LanguageSwitcher } from '@/components/language-switcher'
import { buildDemoDashboard, buildLandingBaseline, buildLandingPreviewSeries } from '@/lib/demo-data'
import { formatNumber } from '@/lib/format'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
import { getLocale } from '@/lib/i18n/server'
import { simulateScenario } from '@/lib/simulation'

const HERO_VIDEO_ID = 'yGzNd62H8yU'
const HERO_VIDEO_SRC =
  `https://www.youtube-nocookie.com/embed/${HERO_VIDEO_ID}` +
  `?autoplay=1&mute=1&controls=0&loop=1&playlist=${HERO_VIDEO_ID}` +
  '&playsinline=1&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1&fs=0&cc_load_policy=0'

const MODULE_ICONS: IconName[] = ['dashboard', 'forecast', 'inventory', 'planner', 'alerts', 'data']
const MODULE_HREFS: string[] = [
  '/login?next=/dashboard',
  '/login?next=/dashboard/forecast',
  '/login?next=/dashboard/inventory',
  '/login?next=/dashboard/planner',
  '/login?next=/dashboard/alerts',
  '/login?next=/dashboard/data',
]

export default async function LandingPage() {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const l = t.landing

  const previewSeries = buildLandingPreviewSeries(locale)
  const nextForecast = previewSeries.find((p) => p.p50 !== null)
  const baselineInput = buildLandingBaseline()
  const baselineResult = simulateScenario(baselineInput.base, {
    promoUpliftPct: 0,
    demandChangePct: 0,
    leadTimeDeltaDays: 0,
    serviceLevelPct: 97,
  })
  const scenarioResult = simulateScenario(baselineInput.base, baselineInput.input)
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
            <a href="#masalah">{l.nav.problems}</a>
            <a href="#solusi">{l.nav.solution}</a>
            <a href="#modul">{l.nav.modules}</a>
            <a href="#arsitektur">{l.nav.architecture}</a>
            <a href="#roadmap">{l.nav.roadmap}</a>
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
              <a href="#solusi" className="btn btn-outline-light btn-lg">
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
              <strong>{stat.value}</strong>
              <span>{stat.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Masalah                                                            */}
      {/* ------------------------------------------------------------------ */}
      <section className="section" id="masalah">
        <div className="section-head">
          <div>
            <span className="eyebrow">{l.problems.eyebrow}</span>
            <h2 className="section-title">
              {l.problems.titleBefore}
              <em>{l.problems.titleEm}</em>
              {l.problems.titleAfter}
            </h2>
          </div>
          <p className="section-desc">{l.problems.desc}</p>
        </div>

        <div className="problem-grid">
          {l.problems.items.map((item) => (
            <article className="problem-card" key={item.no}>
              <span className="num">{item.no}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <span className="metric">{item.metric}</span>
            </article>
          ))}
        </div>

        <div className="problem-quote">
          <Icon name="quote" size={30} />
          <p>
            {l.problems.quoteBefore}
            <span>{l.problems.quoteEm}</span>
            {l.problems.quoteAfter}
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Solusi                                                            */}
      {/* ------------------------------------------------------------------ */}
      <section className="section" id="solusi">
        <div className="section-head">
          <div>
            <span className="eyebrow">{l.solution.eyebrow}</span>
            <h2 className="section-title">
              {l.solution.titleBefore}
              <em>{l.solution.titleEm}</em>
              {l.solution.titleAfter}
            </h2>
          </div>
          <p className="section-desc">{l.solution.desc}</p>
        </div>

        <div className="loop-grid">
          {l.solution.items.map((step) => (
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
      {/* Modul                                                              */}
      {/* ------------------------------------------------------------------ */}
      <section className="section" id="modul">
        <div className="section-head">
          <div>
            <span className="eyebrow">{l.modules.eyebrow}</span>
            <h2 className="section-title">
              {l.modules.titleBefore}
              <em>{l.modules.titleEm}</em>
              {l.modules.titleAfter}
            </h2>
          </div>
          <p className="section-desc">{l.modules.desc}</p>
        </div>

        <div className="module-grid">
          {l.modules.items.map((mod, index) => (
            <Link className="module-card" key={mod.title} href={MODULE_HREFS[index] ?? '/login'}>
              <span className="module-icon">
                <Icon name={MODULE_ICONS[index] ?? 'data'} size={20} />
              </span>
              <h3>{mod.title}</h3>
              <p>{mod.body}</p>
              <span className="module-meta">
                {mod.meta}
                <Icon name="arrowUpRight" size={14} />
              </span>
              {index === 3 ? (
                <span className="badge badge--lime" style={{ alignSelf: 'flex-start' }}>
                  {interpolate(l.modules.plannerExample, {
                    base: formatNumber(baselineResult.orderQty, locale),
                    scenario: formatNumber(scenarioResult.orderQty, locale),
                  })}
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Arsitektur                                                         */}
      {/* ------------------------------------------------------------------ */}
      <section className="section" id="arsitektur">
        <div className="section-head">
          <div>
            <span className="eyebrow">{l.architecture.eyebrow}</span>
            <h2 className="section-title">
              {l.architecture.titleBefore}
              <em>{l.architecture.titleEm}</em>
              {l.architecture.titleAfter}
            </h2>
          </div>
          <p className="section-desc">{l.architecture.desc}</p>
        </div>

        <div className="arch-wrap">
          <div className="arch-grid">
            {l.architecture.columns.map((col, index) => (
              <div className={`arch-col${index === 1 ? ' arch-col--accent' : ''}`} key={col.title}>
                <h4>{col.title}</h4>
                <ul>
                  {col.items.map((item) => (
                    <li key={item}>
                      <Icon name="check" size={14} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="arch-note">
            {l.architecture.notes.map((note) => (
              <div key={note.title}>
                <h4>{note.title}</h4>
                <p>{note.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Roadmap                                                            */}
      {/* ------------------------------------------------------------------ */}
      <section className="section" id="roadmap">
        <div className="section-head">
          <div>
            <span className="eyebrow">{l.roadmap.eyebrow}</span>
            <h2 className="section-title">
              {l.roadmap.titleBefore}
              <em>{l.roadmap.titleEm}</em>
              {l.roadmap.titleAfter}
            </h2>
          </div>
          <p className="section-desc">{l.roadmap.desc}</p>
        </div>

        <div className="roadmap-grid">
          {l.roadmap.items.map((phase) => (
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
          <a href="#masalah">{l.footer.problems}</a>
          <a href="#arsitektur">{l.footer.architecture}</a>
        </div>
      </footer>
    </div>
  )
}
