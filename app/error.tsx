'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { useI18n } from '@/lib/i18n/provider'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { t } = useI18n()
  const s = t.states

  useEffect(() => {
    // Hanya log metadata error, bukan seluruh objek, agar tidak membocorkan detail sensitif ke konsol publik.
    console.error('Terjadi kesalahan aplikasi:', error.digest ?? error.name)
  }, [error])

  return (
    <div className="state-page">
      <div className="state-card">
        <div className="state-code">500</div>
        <h1>{s.errorTitle}</h1>
        <p>{s.errorDesc}</p>
        <div className="state-actions">
          <button type="button" className="btn btn-primary" onClick={() => reset()}>
            {s.retry}
          </button>
          <Link href="/" className="btn btn-outline">
            {s.home}
          </Link>
        </div>
      </div>
    </div>
  )
}
