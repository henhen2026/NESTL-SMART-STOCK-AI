import type { Metadata } from 'next'
import Link from 'next/link'
import { Brand } from '@/components/brand'
import { Icon } from '@/components/icons'
import { LanguageSwitcher } from '@/components/language-switcher'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.about.metaTitle,
    description: t.about.lead,
  }
}

export default async function AboutPage() {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const l = t.landing
  const a = t.about

  return (
    <div className="landing">
      <section className="hero about-hero">
        <div className="about-hero-bg" aria-hidden="true" />
        <nav className="landing-nav" aria-label={a.navAria}>
          <Brand href="/" light />
          <div className="landing-nav-links">
            <a href="/#dampak">{l.nav.impact}</a>
            <a href="/#cara-kerja">{l.nav.how}</a>
            <a href="/#pilot">{l.nav.pilot}</a>
            <Link href="/about" aria-current="page">
              {l.nav.about}
            </Link>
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
            <span className="eyebrow eyebrow--light">{a.eyebrow}</span>
            <h1 className="hero-title">
              {a.titleBefore}
              <em>{a.titleEm}</em>
              {a.titleAfter}
            </h1>
            <p className="hero-lead">{a.lead}</p>
            <div className="hero-actions">
              <Link href="/" className="btn btn-outline-light btn-lg">
                {a.backHome}
              </Link>
              <Link href="/login" className="btn btn-lime btn-lg">
                {l.tryDemo}
                <Icon name="arrowRight" size={17} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Masalah                                                            */}
      {/* ------------------------------------------------------------------ */}
      <section className="section" id="masalah">
        <div className="section-head">
          <div>
            <span className="eyebrow">{a.problems.eyebrow}</span>
            <h2 className="section-title">
              {a.problems.titleBefore}
              <em>{a.problems.titleEm}</em>
              {a.problems.titleAfter}
            </h2>
          </div>
          <p className="section-desc">{a.problems.desc}</p>
        </div>

        <div className="problem-grid">
          {a.problems.items.map((item) => (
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
            {a.problems.quoteBefore}
            <span>{a.problems.quoteEm}</span>
            {a.problems.quoteAfter}
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Solusi                                                             */}
      {/* ------------------------------------------------------------------ */}
      <section className="section" id="solusi">
        <div className="section-head">
          <div>
            <span className="eyebrow">{a.solution.eyebrow}</span>
            <h2 className="section-title">
              {a.solution.titleBefore}
              <em>{a.solution.titleEm}</em>
              {a.solution.titleAfter}
            </h2>
          </div>
          <p className="section-desc">{a.solution.desc}</p>
        </div>

        <div className="loop-grid">
          {a.solution.items.map((step) => (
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

      <footer className="site-footer">
        <div>
          <Brand href="/" compact />
        </div>
        <div className="footer-links">
          <Link href="/">{a.backHome}</Link>
          <Link href="/login">{l.footer.login}</Link>
          <Link href="/login?next=/dashboard">{l.footer.dashboard}</Link>
        </div>
      </footer>
    </div>
  )
}
