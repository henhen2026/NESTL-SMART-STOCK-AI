'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

type CountUpTextProps = {
  /** Teks nilai akhir, mis. "≈10,6%", "8 pekan", atau "32 posisi". */
  value: string
  locale: 'id' | 'en'
  className?: string
}

const VALUE_PATTERN = /^(\D*?)(\d+(?:[.,]\d+)?)(.*)$/

type ParsedValue = {
  prefix: string
  target: number
  decimals: number
  suffix: string
}

function parseValue(value: string): ParsedValue | null {
  const match = value.match(VALUE_PATTERN)
  if (!match) return null
  const [, prefix, numeric, suffix] = match
  const normalized = numeric.replace(',', '.')
  const decimals = normalized.includes('.') ? normalized.split('.')[1].length : 0
  const target = Number.parseFloat(normalized)
  if (!Number.isFinite(target)) return null
  return { prefix, target, decimals, suffix }
}

function formatNumber(n: number, decimals: number, locale: 'id' | 'en') {
  return new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n)
}

/**
 * Menampilkan nilai teks dengan animasi hitung naik saat elemen masuk viewport.
 * Angka final tetap dirender di server (SEO/no-JS) dan animasi dimatikan saat
 * pengguna memilih `prefers-reduced-motion: reduce`.
 */
export function CountUpText({ value, locale, className }: CountUpTextProps) {
  const parsed = useMemo(() => parseValue(value), [value])
  const ref = useRef<HTMLSpanElement>(null)
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    const el = ref.current
    if (!parsed || !el) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) {
      setDisplay(value)
      return
    }

    const { prefix, target, decimals, suffix } = parsed
    const compose = (n: number) => `${prefix}${formatNumber(n, decimals, locale)}${suffix}`

    let frame = 0
    let started = false

    const animate = () => {
      started = true
      const duration = 1500
      const start = performance.now()
      const tick = (now: number) => {
        const progress = Math.min((now - start) / duration, 1)
        const eased = 1 - Math.pow(1 - progress, 3)
        setDisplay(compose(target * eased))
        if (progress < 1) {
          frame = requestAnimationFrame(tick)
        } else {
          setDisplay(compose(target))
        }
      }
      setDisplay(compose(0))
      frame = requestAnimationFrame(tick)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !started) {
            animate()
            observer.disconnect()
          }
        }
      },
      { threshold: 0.4 },
    )
    observer.observe(el)

    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [locale, parsed, value])

  return (
    <span ref={ref} className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {display}
    </span>
  )
}
