'use client'

import { useMemo, useState } from 'react'
import { ForecastChart } from '@/components/charts'
import { Icon } from '@/components/icons'
import { formatDecimal, formatNumber, formatPct, formatWeekLabel } from '@/lib/format'
import { interpolate } from '@/lib/i18n/format'
import { useI18n } from '@/lib/i18n/provider'
import type { ModelMetric, SkuForecast } from '@/lib/types'

type ForecastExplorerProps = {
  forecasts: SkuForecast[]
  modelMetrics: ModelMetric[]
}

const CONFIDENCE_TONE: Record<SkuForecast['confidence'], string> = {
  high: 'badge--healthy',
  medium: 'badge--high',
  low: 'badge--critical',
}

export function ForecastExplorer({ forecasts, modelMetrics }: ForecastExplorerProps) {
  const { locale, t } = useI18n()
  const f = t.forecast
  const [selectedId, setSelectedId] = useState(forecasts[0]?.skuId ?? '')
  const forecast = useMemo(
    () => forecasts.find((item) => item.skuId === selectedId) ?? forecasts[0],
    [forecasts, selectedId],
  )

  const horizon = useMemo(
    () => forecast.series.filter((point) => point.p50 !== null && point.p10 !== null && point.p90 !== null),
    [forecast],
  )

  const nextPoint = horizon[0]
  const totals = horizon.reduce(
    (acc, point) => {
      acc.p10 += point.p10 ?? 0
      acc.p50 += point.p50 ?? 0
      acc.p90 += point.p90 ?? 0
      return acc
    },
    { p10: 0, p50: 0, p90: 0 },
  )
  const actualCount = forecast.series.filter((point) => point.actual !== null).length

  return (
    <div className="stack">
      <article className="card">
        <div className="explorer-top">
          <div className="field">
            <label htmlFor="sku-select">{f.selectSku}</label>
            <select
              id="sku-select"
              className="select-input"
              value={forecast.skuId}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              {forecasts.map((item) => (
                <option key={item.skuId} value={item.skuId}>
                  {item.sku} — {item.name} ({item.brand})
                </option>
              ))}
            </select>
          </div>
          <div className="row wrap" style={{ paddingBottom: 4 }}>
            <span className="badge badge--neutral">
              <Icon name="mapPin" size={13} />
              {forecast.locationName}
            </span>
            <span className={`badge ${CONFIDENCE_TONE[forecast.confidence]}`}>
              {interpolate(f.confidence, { level: t.labels.confidence[forecast.confidence] })}
            </span>
          </div>
        </div>

        <div className="card-body">
          <div className="stat-strip">
            <div className="stat-tile">
              <span>{f.nextP50}</span>
              <strong>
                {nextPoint?.p50 !== null && nextPoint?.p50 !== undefined
                  ? formatNumber(nextPoint.p50, locale)
                  : '—'}
              </strong>
              <small>
                {nextPoint
                  ? interpolate(f.nextP50Sub, { week: formatWeekLabel(nextPoint.week, locale) })
                  : f.noHorizon}
              </small>
            </div>
            <div className="stat-tile">
              <span>{interpolate(f.totalForecast, { weeks: horizon.length })}</span>
              <strong>{formatNumber(totals.p50, locale)}</strong>
              <small>{f.p50Unit}</small>
            </div>
            <div className="stat-tile">
              <span>{f.rangeNext}</span>
              <strong>
                {nextPoint
                  ? `${formatNumber(nextPoint.p10 ?? 0, locale)}–${formatNumber(nextPoint.p90 ?? 0, locale)}`
                  : '—'}
              </strong>
              <small>{f.rangeSub}</small>
            </div>
            <div className="stat-tile">
              <span>{f.accuracy}</span>
              <strong>{forecast.mape > 0 ? formatPct((1 - forecast.mape) * 100, 1, locale) : '—'}</strong>
              <small>
                {interpolate(f.actualModel, { actual: actualCount, model: forecast.modelVersion })}
              </small>
            </div>
          </div>

          <div className="mt-20">
            <ForecastChart
              series={forecast.series}
              height={336}
              locale={locale}
              ariaLabel={interpolate(f.chartAria, {
                name: forecast.name,
                location: forecast.locationName,
              })}
            />
            <p className="chart-tooltip-note">
              {interpolate(f.chartNote, { actual: actualCount, horizon: horizon.length })}
            </p>
          </div>
        </div>
      </article>

      <section className="grid grid-1-2">
        <article className="card card-pad">
          <div className="card-head" style={{ padding: 0 }}>
            <div>
              <h2 className="card-title">{f.driversTitle}</h2>
              <p className="card-sub">{interpolate(f.driversSub, { sku: forecast.sku })}</p>
            </div>
          </div>
          {forecast.drivers.length > 0 ? (
            <div className="driver-list mt-16">
              {forecast.drivers.map((driver) => {
                const negative = /^[−-]/.test(driver.impact.trim())
                return (
                  <div className="driver-row" key={`${driver.factor}-${driver.impact}`}>
                    <span>{driver.factor}</span>
                    <span className={`driver-impact ${negative ? 'driver-impact--neg' : 'driver-impact--pos'}`}>
                      {driver.impact}
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="card-sub mt-12">
              {f.driversEmptyBefore} <span className="mono">drivers</span>
              {f.driversEmptyAfter}
            </p>
          )}
          <div className="assumption-note mt-20">{f.assumptionNote}</div>
        </article>

        <article className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">{f.horizonTitle}</h2>
              <p className="card-sub">{interpolate(f.horizonSub, { weeks: horizon.length })}</p>
            </div>
            <span className="badge badge--ink nowrap">{forecast.sku}</span>
          </div>
          <div className="card-body" style={{ paddingLeft: 0, paddingRight: 0 }}>
            {horizon.length === 0 ? (
              <div className="empty-state">
                <h3>{f.horizonEmptyTitle}</h3>
                <p>{f.horizonEmptyDesc}</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table horizon-table">
                  <thead>
                    <tr>
                      <th>{f.colWeek}</th>
                      <th className="num">{f.colP10}</th>
                      <th className="num">{f.colP50}</th>
                      <th className="num">{f.colP90}</th>
                      <th>{f.colNotes}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {horizon.map((point) => (
                      <tr key={point.week}>
                        <td>
                          <span className="cell-main">{formatWeekLabel(point.week, locale)}</span>
                          <span className="cell-sub mono">{point.week}</span>
                        </td>
                        <td className="num muted">{formatNumber(point.p10 ?? 0, locale)}</td>
                        <td className="num">
                          <strong>{formatNumber(point.p50 ?? 0, locale)}</strong>
                        </td>
                        <td className="num muted">{formatNumber(point.p90 ?? 0, locale)}</td>
                        <td>
                          {point.promo ? (
                            <span className="badge badge--lime">{f.promo}</span>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={{ background: 'var(--paper-2)', fontWeight: 700 }}>
                      <td>{interpolate(f.totalWeeks, { weeks: horizon.length })}</td>
                      <td className="num">{formatNumber(totals.p10, locale)}</td>
                      <td className="num">{formatNumber(totals.p50, locale)}</td>
                      <td className="num">{formatNumber(totals.p90, locale)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </article>
      </section>

      {modelMetrics.length > 0 ? (
        <article className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">{f.modelTitle}</h2>
              <p className="card-sub">{f.modelSub}</p>
            </div>
          </div>
          <div className="card-body" style={{ paddingLeft: 0, paddingRight: 0 }}>
            <div className="table-wrap">
              <table className="data-table model-table">
                <thead>
                  <tr>
                    <th>{f.colModel}</th>
                    <th className="num">{f.colWmape}</th>
                    <th className="num">{f.colBias}</th>
                    <th className="num">{f.colPinball}</th>
                    <th>{f.colNote}</th>
                  </tr>
                </thead>
                <tbody>
                  {modelMetrics.map((metric, index) => (
                    <tr key={metric.model} className={index === modelMetrics.length - 1 ? 'is-selected' : undefined}>
                      <td>
                        <span className="cell-main">{metric.model}</span>
                      </td>
                      <td className="num">{formatPct(metric.wmape * 100, 1, locale)}</td>
                      <td className="num">
                        {metric.bias > 0 ? '+' : ''}
                        {formatDecimal(metric.bias, 1, locale)}%
                      </td>
                      <td className="num">{formatDecimal(metric.pinball * 100, 1, locale)}%</td>
                      <td className="muted">{metric.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </article>
      ) : null}
    </div>
  )
}
