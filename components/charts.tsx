import { formatCompact, formatDateLong, formatNumber } from '@/lib/format'
import type { Locale } from '@/lib/i18n/config'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
import type { ForecastPoint } from '@/lib/types'

function niceMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 10
  const exponent = Math.floor(Math.log10(value))
  const magnitude = 10 ** exponent
  const fraction = value / magnitude
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10
  return niceFraction * magnitude
}

type ForecastChartProps = {
  series: ForecastPoint[]
  height?: number
  showLegend?: boolean
  showPromo?: boolean
  ariaLabel?: string
  locale?: Locale
}

/**
 * Grafik forecast murni SVG (tanpa library chart, aman untuk Server Component).
 * - Garis gelap: aktual historis
 * - Garis hijau putus-putus: median forecast (P50)
 * - Pita hijau transparan: rentang ketidakpastian P10–P90
 * - Kolom lime tipis: minggu promo
 */
export function ForecastChart({
  series,
  height = 300,
  showLegend = true,
  showPromo = true,
  ariaLabel,
  locale = 'id',
}: ForecastChartProps) {
  const t = getDictionary(locale)
  const points = series.filter(
    (p) => p.actual !== null || p.p50 !== null || p.p10 !== null || p.p90 !== null,
  )
  const n = points.length

  if (n === 0) {
    return (
      <div className="empty-state" style={{ padding: '32px 16px' }}>
        <h3>{t.charts.noSeriesTitle}</h3>
        <p>{t.charts.noSeriesDesc}</p>
      </div>
    )
  }

  const W = 760
  const H = height
  const padL = 54
  const padR = 14
  const padT = 14
  const padB = 34
  const plotW = W - padL - padR
  const plotH = H - padT - padB

  const xFor = (i: number) => (n === 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW)

  let maxValue = 0
  let hasActual = false
  let hasForecast = false
  let hasBand = false
  for (const p of points) {
    if (p.actual !== null) {
      maxValue = Math.max(maxValue, p.actual)
      hasActual = true
    }
    if (p.p50 !== null) {
      maxValue = Math.max(maxValue, p.p50)
      hasForecast = true
    }
    if (p.p90 !== null) {
      maxValue = Math.max(maxValue, p.p90)
      hasBand = true
    }
  }
  const yMax = niceMax(maxValue * 1.06)
  const yFor = (v: number) => padT + (1 - v / yMax) * plotH

  // ---- Garis aktual (segmen kontigu) ----------------------------------------
  const actualSegments: string[] = []
  let currentSegment = ''
  for (let i = 0; i < n; i += 1) {
    const p = points[i]
    if (p.actual === null) {
      if (currentSegment) {
        actualSegments.push(currentSegment)
        currentSegment = ''
      }
      continue
    }
    const cmd = currentSegment ? 'L' : 'M'
    currentSegment += `${cmd}${xFor(i).toFixed(1)},${yFor(p.actual).toFixed(1)} `
  }
  if (currentSegment) actualSegments.push(currentSegment)

  // ---- Garis P50 (disambungkan ke aktual terakhir bila bersebelahan) --------
  const forecastIdx: number[] = []
  for (let i = 0; i < n; i += 1) {
    if (points[i].p50 !== null) forecastIdx.push(i)
  }
  let p50Path = ''
  if (forecastIdx.length > 0) {
    const firstIdx = forecastIdx[0]
    const parts: string[] = []
    if (firstIdx > 0 && points[firstIdx - 1].actual !== null) {
      parts.push(`M${xFor(firstIdx - 1).toFixed(1)},${yFor(points[firstIdx - 1].actual as number).toFixed(1)}`)
    }
    forecastIdx.forEach((i, k) => {
      const cmd = parts.length === 0 && k === 0 ? 'M' : 'L'
      parts.push(`${cmd}${xFor(i).toFixed(1)},${yFor(points[i].p50 as number).toFixed(1)}`)
    })
    p50Path = parts.join(' ')
  }

  // ---- Pita P10–P90 (run kontigu) -------------------------------------------
  const bandRuns: Array<Array<{ i: number; p10: number; p90: number }>> = []
  let run: Array<{ i: number; p10: number; p90: number }> = []
  for (let i = 0; i < n; i += 1) {
    const p = points[i]
    if (p.p10 !== null && p.p90 !== null) {
      run.push({ i, p10: p.p10, p90: p.p90 })
    } else if (run.length > 0) {
      bandRuns.push(run)
      run = []
    }
  }
  if (run.length > 0) bandRuns.push(run)
  const bandPaths = bandRuns
    .filter((r) => r.length >= 2)
    .map((r) => {
      const top = r.map((pt) => `${xFor(pt.i).toFixed(1)},${yFor(pt.p90).toFixed(1)}`).join(' L')
      const bottom = [...r]
        .reverse()
        .map((pt) => `${xFor(pt.i).toFixed(1)},${yFor(pt.p10).toFixed(1)}`)
        .join(' L')
      return `M${top} L${bottom} Z`
    })

  // ---- Sumbu ------------------------------------------------------------------
  const yTicks = [0, 1, 2, 3, 4].map((k) => (yMax * k) / 4)
  const xStep = Math.max(1, Math.ceil(n / 8))
  const xLabelIdx = new Set<number>()
  for (let i = 0; i < n; i += xStep) xLabelIdx.add(i)
  const lastIdx = n - 1
  const prevShown = [...xLabelIdx].filter((i) => i <= lastIdx).pop()
  if (prevShown === undefined || lastIdx - prevShown >= Math.max(2, Math.floor(xStep / 2))) {
    xLabelIdx.add(lastIdx)
  }

  const bandWidth = n > 1 ? Math.max(6, (plotW / (n - 1)) * 0.62) : 18

  return (
    <div className="chart-wrap">
      <svg role="img" aria-label={ariaLabel ?? t.charts.defaultAria} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        {/* Grid horizontal & label sumbu Y */}
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              x2={W - padR}
              y1={yFor(tick)}
              y2={yFor(tick)}
              stroke="var(--line)"
              strokeWidth={1}
              strokeDasharray={tick === 0 ? undefined : '3 4'}
            />
            <text
              x={padL - 8}
              y={yFor(tick) + 3.5}
              textAnchor="end"
              fontSize={10.5}
              fill="var(--muted-2)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatCompact(tick, locale)}
            </text>
          </g>
        ))}

        {/* Sorotan minggu promo */}
        {showPromo &&
          points.map((p, i) =>
            p.promo ? (
              <rect
                key={`promo-${p.week}-${i}`}
                x={xFor(i) - bandWidth / 2}
                y={padT}
                width={bandWidth}
                height={plotH}
                rx={4}
                fill="#c9ea6e"
                opacity={0.24}
              />
            ) : null,
          )}

        {/* Pita P10–P90 */}
        {bandPaths.map((d, i) => (
          <path key={`band-${i}`} d={d} fill="var(--green)" opacity={0.16} />
        ))}

        {/* Garis forecast P50 */}
        {p50Path ? (
          <path
            d={p50Path}
            fill="none"
            stroke="var(--green)"
            strokeWidth={2.2}
            strokeDasharray="6 4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {/* Garis aktual */}
        {actualSegments.map((d, i) => (
          <path
            key={`actual-${i}`}
            d={d}
            fill="none"
            stroke="var(--ink)"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* Titik aktual & forecast */}
        {points.map((p, i) => (
          <g key={`dot-${p.week}-${i}`}>
            {p.actual !== null ? <circle cx={xFor(i)} cy={yFor(p.actual)} r={2.8} fill="var(--ink)" /> : null}
            {p.p50 !== null ? <circle cx={xFor(i)} cy={yFor(p.p50)} r={2.4} fill="var(--paper)" stroke="var(--green)" strokeWidth={1.8} /> : null}
            {showPromo && p.promo ? <circle cx={xFor(i)} cy={H - padB + 10} r={2.6} fill="var(--green)" opacity={0.85} /> : null}
          </g>
        ))}

        {/* Label sumbu X */}
        {[...xLabelIdx]
          .filter((i) => i >= 0 && i < n)
          .map((i) => (
            <text
              key={`xl-${i}`}
              x={xFor(i)}
              y={H - 8}
              textAnchor={i === 0 ? 'start' : i === lastIdx ? 'end' : 'middle'}
              fontSize={10.5}
              fill="var(--muted-2)"
            >
              {points[i].label}
            </text>
          ))}

        {/* Area hover transparan dengan tooltip native */}
        {points.map((p, i) => {
          const left = i === 0 ? padL : (xFor(i - 1) + xFor(i)) / 2
          const right = i === n - 1 ? W - padR : (xFor(i) + xFor(i + 1)) / 2
          const lines = [interpolate(t.charts.weekTooltip, { date: formatDateLong(p.week, locale) })]
          if (p.actual !== null) lines.push(interpolate(t.charts.actualTooltip, { value: formatNumber(p.actual, locale) }))
          if (p.p50 !== null) lines.push(interpolate(t.charts.p50Tooltip, { value: formatNumber(p.p50, locale) }))
          if (p.p10 !== null && p.p90 !== null) {
            lines.push(
              interpolate(t.charts.rangeTooltip, {
                range: `${formatNumber(p.p10, locale)}–${formatNumber(p.p90, locale)}`,
              }),
            )
          }
          if (p.promo) lines.push(t.charts.promoWeek)
          return (
            <rect
              key={`hit-${p.week}-${i}`}
              x={left}
              y={padT}
              width={Math.max(0, right - left)}
              height={plotH}
              fill="transparent"
            >
              <title>{lines.join('\n')}</title>
            </rect>
          )
        })}
      </svg>

      {showLegend ? (
        <div className="chart-legend">
          {hasActual ? (
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: 'var(--ink)' }} />
              {t.charts.actual}
            </span>
          ) : null}
          {hasForecast ? (
            <span className="legend-item">
              <span className="legend-swatch legend-swatch--dashed" style={{ color: 'var(--green)' }} />
              {t.charts.forecastP50}
            </span>
          ) : null}
          {hasBand ? (
            <span className="legend-item">
              <span className="legend-box" style={{ background: 'rgba(30, 106, 81, 0.22)' }} />
              {t.charts.range}
            </span>
          ) : null}
          {showPromo && points.some((p) => p.promo) ? (
            <span className="legend-item">
              <span className="legend-box" style={{ background: 'rgba(201, 234, 110, 0.6)' }} />
              {t.charts.promoWeek}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Donut chart
// ---------------------------------------------------------------------------

export type DonutSegment = {
  key: string
  label: string
  value: number
  color: string
}

type DonutChartProps = {
  segments: DonutSegment[]
  centerValue: string
  centerLabel: string
  title?: string
}

export function DonutChart({ segments, centerValue, centerLabel, title }: DonutChartProps) {
  const total = segments.reduce((sum, s) => sum + s.value, 0)
  const R = 56
  const C = 2 * Math.PI * R
  const stroke = 18
  let offset = 0

  return (
    <div className="donut-layout">
      <svg className="donut-svg" viewBox="0 0 148 148" role="img" aria-label={title ?? `${centerLabel}: ${centerValue}`}>
        <circle cx="74" cy="74" r={R} fill="none" stroke="var(--gray-soft)" strokeWidth={stroke} />
        {total > 0
          ? segments.map((seg) => {
              if (seg.value <= 0) return null
              const fraction = seg.value / total
              const dash = fraction * C
              const circle = (
                <circle
                  key={seg.key}
                  cx="74"
                  cy="74"
                  r={R}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${Math.max(dash - 2, 0.5)} ${C - Math.max(dash - 2, 0.5)}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                  transform="rotate(-90 74 74)"
                >
                  <title>{`${seg.label}: ${seg.value} (${(fraction * 100).toFixed(1)}%)`}</title>
                </circle>
              )
              offset += dash
              return circle
            })
          : null}
        <text
          x="74"
          y="70"
          textAnchor="middle"
          fontSize="28"
          fill="var(--ink)"
          style={{ fontFamily: 'var(--font-serif)', fontWeight: 500 }}
        >
          {centerValue}
        </text>
        <text x="74" y="90" textAnchor="middle" fontSize="11" fill="var(--muted)">
          {centerLabel}
        </text>
      </svg>

      <div className="donut-legend">
        {segments.map((seg) => {
          const pct = total > 0 ? (seg.value / total) * 100 : 0
          return (
            <div className="donut-row" key={seg.key}>
              <span className="donut-row-label">
                <span className="swatch" style={{ background: seg.color }} />
                {seg.label}
              </span>
              <span>
                <strong>{seg.value}</strong>
                <small>{pct.toFixed(0)}%</small>
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sparkline
// ---------------------------------------------------------------------------

type SparklineProps = {
  values: number[]
  width?: number
  height?: number
  color?: string
  fill?: boolean
  ariaLabel?: string
  locale?: Locale
}

export function Sparkline({
  values,
  width = 120,
  height = 36,
  color = 'var(--green)',
  fill = false,
  ariaLabel,
  locale = 'id',
}: SparklineProps) {
  const t = getDictionary(locale)
  const clean = values.filter((v) => Number.isFinite(v))
  if (clean.length < 2) return null
  const max = Math.max(...clean)
  const min = Math.min(...clean)
  const range = max - min || 1
  const pad = 3
  const pts = clean.map((v, i) => {
    const x = pad + (i / (clean.length - 1)) * (width - pad * 2)
    const y = pad + (1 - (v - min) / range) * (height - pad * 2)
    return [x, y] as const
  })
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${height} L${pts[0][0].toFixed(1)},${height} Z`

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel ?? t.charts.sparkAria} style={{ overflow: 'visible' }}>
      {fill ? <path d={area} fill={color} opacity={0.12} /> : null}
      <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
