'use client'

import Link from 'next/link'
import { useI18n } from '@/lib/i18n/provider'

type BrandProps = {
  href?: string
  light?: boolean
  compact?: boolean
}

export function BrandMark({ size = 44 }: { size?: number }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }} aria-hidden="true">
      <img src="/nestle-logo.png" alt="" width={size} height={size} className="brand-logo" />
    </span>
  )
}

export function Brand({ href = '/', light = false, compact = false }: BrandProps) {
  const { t } = useI18n()
  const content = (
    <>
      <BrandMark />
      <span className="brand-text">
        <span className="brand-name">{t.common.brandName}</span>
        {!compact ? <span className="brand-sub">{t.common.brandSub}</span> : null}
      </span>
    </>
  )

  if (!href) {
    return <span className={`brand${light ? ' brand--light' : ''}`}>{content}</span>
  }

  return (
    <Link href={href} className={`brand${light ? ' brand--light' : ''}`} aria-label={t.common.brandAria}>
      {content}
    </Link>
  )
}
