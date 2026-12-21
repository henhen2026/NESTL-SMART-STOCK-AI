'use client'

import { useMemo, useState } from 'react'
import { Icon } from '@/components/icons'
import { StatusBadge } from '@/components/ui'
import { formatDateShort, formatDecimal, formatNumber, formatRupiahCompact } from '@/lib/format'
import { interpolate } from '@/lib/i18n/format'
import { useI18n } from '@/lib/i18n/provider'
import type { InventoryRecord, InventoryStatus } from '@/lib/types'

type InventoryTableProps = {
  records: InventoryRecord[]
  initialQuery?: string
}

type StatusFilter = 'all' | InventoryStatus

const STATUS_FILTERS: StatusFilter[] = ['all', 'critical', 'low', 'healthy', 'overstock']

export function InventoryTable({ records, initialQuery = '' }: InventoryTableProps) {
  const { locale, t } = useI18n()
  const inv = t.inventory
  const [query, setQuery] = useState(initialQuery)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [location, setLocation] = useState('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const locations = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number }>()
    for (const record of records) {
      const current = map.get(record.locationId)
      if (current) current.count += 1
      else map.set(record.locationId, { id: record.locationId, name: record.locationName, count: 1 })
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, locale))
  }, [records, locale])

  const countByStatus = useMemo(() => {
    const counts: Record<StatusFilter, number> = { all: records.length, critical: 0, low: 0, healthy: 0, overstock: 0 }
    for (const record of records) counts[record.status] += 1
    return counts
  }, [records])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return records.filter((record) => {
      if (status !== 'all' && record.status !== status) return false
      if (location !== 'all' && record.locationId !== location) return false
      if (!needle) return true
      return [record.sku, record.name, record.brand, record.category, record.locationName, record.locationCode, record.city]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [records, query, status, location])

  const isFiltering = query.trim() !== '' || status !== 'all' || location !== 'all'

  function resetFilters() {
    setQuery('')
    setStatus('all')
    setLocation('all')
  }

  return (
    <article className="card">
      <div className="table-toolbar">
        <div className="search-box">
          <Icon name="search" size={17} />
          <label htmlFor="inventory-search" className="sr-only">
            {inv.searchSr}
          </label>
          <input
            id="inventory-search"
            type="search"
            className="input"
            placeholder={inv.searchPlaceholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        <label htmlFor="inventory-location" className="sr-only">
          {inv.filterLocationSr}
        </label>
        <select
          id="inventory-location"
          className="select-input"
          value={location}
          onChange={(event) => setLocation(event.target.value)}
        >
          <option value="all">{interpolate(inv.allLocations, { count: records.length })}</option>
          {locations.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({item.count})
            </option>
          ))}
        </select>

        <div className="filter-chips" role="group" aria-label={inv.filterStatusAria}>
          {STATUS_FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              className={`filter-chip${status === key ? ' active' : ''}`}
              aria-pressed={status === key}
              onClick={() => setStatus(key)}
            >
              {key === 'all' ? inv.all : t.labels.status[key]}
              <span className="count">{countByStatus[key]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{inv.colProduct}</th>
              <th>{inv.colLocation}</th>
              <th>{inv.colStatus}</th>
              <th className="num">{inv.colOnHand}</th>
              <th className="num">{inv.colInTransit}</th>
              <th className="num">{inv.colDailyDemand}</th>
              <th className="num">{inv.colDoh}</th>
              <th className="num">{inv.colSafetyStock}</th>
              <th className="num">{inv.colLeadTime}</th>
              <th className="num">{inv.colSuggestedOrder}</th>
              <th aria-label={inv.colActions} />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={11}>
                  <div className="empty-state" style={{ padding: '32px 16px' }}>
                    <span className="empty-icon">
                      <Icon name="search" size={22} />
                    </span>
                    <h3>{inv.emptyFilteredTitle}</h3>
                    <p>{inv.emptyFilteredDesc}</p>
                    {isFiltering ? (
                      <button type="button" className="btn btn-outline btn-sm mt-8" onClick={resetFilters}>
                        {inv.resetFilter}
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((record) => {
                const expanded = expandedId === record.id
                const orderValue = record.suggestedOrder * record.unitCost
                const dohTone =
                  record.status === 'critical'
                    ? 'var(--red-dark)'
                    : record.status === 'low'
                      ? 'var(--amber)'
                      : record.status === 'overstock'
                        ? 'var(--blue)'
                        : 'var(--ink)'
                return (
                  <FragmentRow
                    key={record.id}
                    record={record}
                    expanded={expanded}
                    dohTone={dohTone}
                    orderValue={orderValue}
                    onToggle={() => setExpandedId(expanded ? null : record.id)}
                  />
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="table-footer">
        <span>
          {interpolate(inv.footerShowing, {
            shown: filtered.length,
            total: records.length,
            date: formatDateShort(records[0]?.snapshotDate, locale),
          })}
        </span>
        <span>{inv.footerNote}</span>
      </div>
    </article>
  )
}

function FragmentRow({
  record,
  expanded,
  dohTone,
  orderValue,
  onToggle,
}: {
  record: InventoryRecord
  expanded: boolean
  dohTone: string
  orderValue: number
  onToggle: () => void
}) {
  const { locale, t } = useI18n()
  const inv = t.inventory
  return (
    <>
      <tr>
        <td>
          <span className="cell-main">{record.name}</span>
          <span className="cell-sku">
            {record.sku} · {record.category} · {interpolate(inv.casePerCarton, { case: record.caseSize })}
          </span>
        </td>
        <td>
          <span className="cell-main">{record.locationName}</span>
          <span className="cell-sub">
            {record.locationCode} · {record.city}
          </span>
        </td>
        <td>
          <StatusBadge status={record.status} />
        </td>
        <td className="num">{formatNumber(record.onHand, locale)}</td>
        <td className="num muted">{formatNumber(record.inTransit, locale)}</td>
        <td className="num">{formatNumber(record.avgDailyDemand, locale)}</td>
        <td className="num">
          <strong style={{ color: dohTone }}>{formatDecimal(record.daysOfCover, 1, locale)}</strong>
          <span className="cell-sub">{inv.dayUnit}</span>
        </td>
        <td className="num muted">{formatNumber(record.safetyStock, locale)}</td>
        <td className="num">{interpolate(inv.leadTimeValue, { days: record.leadTimeDays })}</td>
        <td className="num">
          {record.suggestedOrder > 0 ? (
            <>
              <strong>{formatNumber(record.suggestedOrder, locale)}</strong>
              <span className="cell-sub">{formatRupiahCompact(orderValue, locale)}</span>
            </>
          ) : (
            <span className="muted">—</span>
          )}
        </td>
        <td className="num">
          <button type="button" className="link-btn" onClick={onToggle} aria-expanded={expanded}>
            {expanded ? inv.close : inv.details}
          </button>
        </td>
      </tr>
      {expanded ? (
        <tr className="table-detail-row">
          <td colSpan={11}>
            <strong style={{ color: 'var(--ink)' }}>{inv.rationaleTitle}</strong>
            <p style={{ marginTop: 4 }}>{record.rationale}</p>
            <div className="table-detail-grid">
              <div>
                <strong>{inv.reorderPoint}</strong>
                <span>
                  {formatNumber(record.reorderPoint, locale)} {t.planner.caseSmall}
                </span>
              </div>
              <div>
                <strong>{inv.totalAvailable}</strong>
                <span>
                  {interpolate(inv.totalAvailableSub, {
                    cases: formatNumber(record.onHand + record.inTransit, locale),
                  })}
                </span>
              </div>
              <div>
                <strong>{inv.orderValueLabel}</strong>
                <span>
                  {record.suggestedOrder > 0 ? formatRupiahCompact(orderValue, locale) : inv.noOrder}
                </span>
              </div>
              <div>
                <strong>{inv.orderBefore}</strong>
                <span>
                  {record.suggestedOrder > 0 ? formatDateShort(record.orderByDate, locale) : '—'}
                </span>
              </div>
              <div>
                <strong>{inv.unitCost}</strong>
                <span>{formatRupiahCompact(record.unitCost, locale)}</span>
              </div>
              <div>
                <strong>{inv.shelfLife}</strong>
                <span>
                  {record.shelfLifeDays
                    ? interpolate(inv.shelfLifeValue, { days: formatNumber(record.shelfLifeDays, locale) })
                    : '—'}
                </span>
              </div>
              <div>
                <strong>{inv.statusLabel}</strong>
                <span>{t.labels.status[record.status]}</span>
              </div>
              <div>
                <strong>{inv.snapshot}</strong>
                <span>{formatDateShort(record.snapshotDate, locale)}</span>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  )
}
