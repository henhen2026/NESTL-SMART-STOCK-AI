import Link from 'next/link'
import { Brand } from '@/components/brand'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'

export default async function NotFound() {
  const locale = await getLocale()
  const s = getDictionary(locale).states

  return (
    <div className="state-page">
      <div className="state-card">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 26 }}>
          <Brand href="/" />
        </div>
        <div className="state-code">404</div>
        <h1>{s.notFoundTitle}</h1>
        <p>{s.notFoundDesc}</p>
        <div className="state-actions">
          <Link href="/" className="btn btn-primary">
            {s.home}
          </Link>
          <Link href="/dashboard" className="btn btn-outline">
            {s.openDashboard}
          </Link>
        </div>
      </div>
    </div>
  )
}
