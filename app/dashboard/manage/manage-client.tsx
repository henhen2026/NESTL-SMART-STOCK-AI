'use client'

import { useActionState, useEffect, useState } from 'react'
import { Icon } from '@/components/icons'
import { SeverityBadge, StatusBadge } from '@/components/ui'
import { formatDateLong, formatDecimal, formatNumber, formatRupiahCompact } from '@/lib/format'
import { interpolate } from '@/lib/i18n/format'
import { useI18n } from '@/lib/i18n/provider'
import type { MasterLocation, MasterProduct, MasterScenario } from '@/lib/data/master'
import type { AlertItem, InventoryRecord } from '@/lib/types'
import {
  deleteScenarioAction,
  saveAlertAction,
  saveInventoryAction,
  saveLocationAction,
  saveProductAction,
  saveScenarioAction,
  setAlertStatusAction,
  toggleLocationAction,
  toggleProductAction,
  type ManageActionState,
} from './actions'

type Tab = 'products' | 'locations' | 'inventory' | 'alerts' | 'scenarios'
const TABS: Tab[] = ['products', 'locations', 'inventory', 'alerts', 'scenarios']

type ManageClientProps = {
  products: MasterProduct[]
  locations: MasterLocation[]
  scenarios: MasterScenario[]
  positions: InventoryRecord[]
  alerts: AlertItem[]
  canManageMaster: boolean
  canManageOps: boolean
  today: string
  initialTab?: string
}

function StateBanner({ state }: { state: ManageActionState }) {
  if (!state) return null
  if (state.error) {
    return (
      <div className="form-error" role="alert">
        <Icon name="alertCircle" size={16} />
        <span>{state.error}</span>
      </div>
    )
  }
  if (state.ok) {
    return (
      <div className="form-success" role="status">
        <Icon name="check" size={16} />
        <span>{state.ok}</span>
      </div>
    )
  }
  return null
}

function ReadOnlyHint({ text }: { text: string }) {
  return (
    <div className="form-note" role="status">
      <Icon name="lock" size={15} />
      <span>{text}</span>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Produk                                                                     */
/* -------------------------------------------------------------------------- */

function ProductForm({ product, onDone }: { product?: MasterProduct; onDone?: () => void }) {
  const { t } = useI18n()
  const m = t.manage
  const fl = m.fieldLabels
  const p = m.products
  const [state, action, pending] = useActionState<ManageActionState, FormData>(saveProductAction, undefined)
  const prefix = product ? `product-${product.id}` : 'product-new'

  useEffect(() => {
    if (state?.ok) onDone?.()
  }, [state, onDone])

  return (
    <form action={action} className="manage-form">
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <StateBanner state={state} />
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${prefix}-sku`}>{fl.sku}</label>
          <input id={`${prefix}-sku`} name="sku" className="input" required maxLength={60} defaultValue={product?.sku ?? ''} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-name`}>{fl.name}</label>
          <input id={`${prefix}-name`} name="name" className="input" required maxLength={160} defaultValue={product?.name ?? ''} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-brand`}>{fl.brand}</label>
          <input id={`${prefix}-brand`} name="brand" className="input" required maxLength={120} defaultValue={product?.brand ?? ''} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-category`}>{fl.category}</label>
          <input id={`${prefix}-category`} name="category" className="input" required maxLength={120} defaultValue={product?.category ?? ''} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-unit`}>{fl.unit}</label>
          <input id={`${prefix}-unit`} name="unit" className="input" maxLength={40} defaultValue={product?.unit ?? 'case'} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-case`}>{fl.caseSize}</label>
          <input id={`${prefix}-case`} name="caseSize" type="number" min={1} step={1} required className="input" defaultValue={product?.caseSize ?? 12} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-shelf`}>{fl.shelfLifeDays}</label>
          <input id={`${prefix}-shelf`} name="shelfLifeDays" type="number" min={1} step={1} className="input" defaultValue={product?.shelfLifeDays ?? ''} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-cost`}>{fl.unitCost}</label>
          <input id={`${prefix}-cost`} name="unitCost" type="number" min={0} step="0.01" required className="input" defaultValue={product?.unitCost ?? 0} />
        </div>
      </div>
      <label className="check-field" htmlFor={`${prefix}-active`}>
        <input id={`${prefix}-active`} type="checkbox" name="isActive" value="1" defaultChecked={product ? product.isActive : true} />
        <span>{p.active}</span>
      </label>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          <Icon name={product ? 'check' : 'plus'} size={15} />
          {pending ? '…' : p.save}
        </button>
      </div>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/* Lokasi                                                                     */
/* -------------------------------------------------------------------------- */

function LocationForm({ location, onDone }: { location?: MasterLocation; onDone?: () => void }) {
  const { t } = useI18n()
  const m = t.manage
  const fl = m.fieldLabels
  const l = m.locations
  const [state, action, pending] = useActionState<ManageActionState, FormData>(saveLocationAction, undefined)
  const prefix = location ? `location-${location.id}` : 'location-new'

  useEffect(() => {
    if (state?.ok) onDone?.()
  }, [state, onDone])

  return (
    <form action={action} className="manage-form">
      {location ? <input type="hidden" name="id" value={location.id} /> : null}
      <StateBanner state={state} />
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${prefix}-code`}>{fl.code}</label>
          <input id={`${prefix}-code`} name="code" className="input" required maxLength={40} defaultValue={location?.code ?? ''} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-name`}>{fl.name}</label>
          <input id={`${prefix}-name`} name="name" className="input" required maxLength={160} defaultValue={location?.name ?? ''} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-type`}>{fl.type}</label>
          <select id={`${prefix}-type`} name="type" className="select-input" defaultValue={location?.type ?? 'dc'}>
            <option value="dc">{l.typeDc}</option>
            <option value="plant">{l.typePlant}</option>
            <option value="distributor">{l.typeDistributor}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-city`}>{fl.city}</label>
          <input id={`${prefix}-city`} name="city" className="input" maxLength={100} defaultValue={location?.city ?? ''} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-region`}>{fl.region}</label>
          <input id={`${prefix}-region`} name="region" className="input" maxLength={100} defaultValue={location?.region ?? ''} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-lead`}>{fl.leadTimeDays}</label>
          <input id={`${prefix}-lead`} name="leadTimeDays" type="number" min={0} max={365} step={1} required className="input" defaultValue={location?.leadTimeDays ?? 7} />
        </div>
      </div>
      <label className="check-field" htmlFor={`${prefix}-active`}>
        <input id={`${prefix}-active`} type="checkbox" name="isActive" value="1" defaultChecked={location ? location.isActive : true} />
        <span>{l.active}</span>
      </label>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          <Icon name={location ? 'check' : 'plus'} size={15} />
          {pending ? '…' : l.save}
        </button>
      </div>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/* Stok                                                                       */
/* -------------------------------------------------------------------------- */

function InventoryForm({ products, locations, today }: { products: MasterProduct[]; locations: MasterLocation[]; today: string }) {
  const { t } = useI18n()
  const m = t.manage
  const fl = m.fieldLabels
  const inv = m.inventory
  const [state, action, pending] = useActionState<ManageActionState, FormData>(saveInventoryAction, undefined)

  return (
    <form action={action} className="manage-form">
      <StateBanner state={state} />
      <div className="form-grid">
        <div className="field">
          <label htmlFor="inv-product">{fl.product}</label>
          <select id="inv-product" name="productId" className="select-input" required defaultValue="">
            <option value="" disabled>
              {fl.product}
            </option>
            {products
              .filter((p) => p.isActive)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="inv-location">{fl.location}</label>
          <select id="inv-location" name="locationId" className="select-input" required defaultValue="">
            <option value="" disabled>
              {fl.location}
            </option>
            {locations
              .filter((l) => l.isActive)
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.code})
                </option>
              ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="inv-date">{fl.snapshotDate}</label>
          <input id="inv-date" name="snapshotDate" type="date" className="input" required defaultValue={today} />
        </div>
        <div className="field">
          <label htmlFor="inv-onhand">{fl.onHand}</label>
          <input id="inv-onhand" name="onHand" type="number" min={0} step="0.01" required className="input" defaultValue={0} />
        </div>
        <div className="field">
          <label htmlFor="inv-transit">{fl.inTransit}</label>
          <input id="inv-transit" name="inTransit" type="number" min={0} step="0.01" required className="input" defaultValue={0} />
        </div>
        <div className="field">
          <label htmlFor="inv-reserved">{fl.reserved}</label>
          <input id="inv-reserved" name="reserved" type="number" min={0} step="0.01" required className="input" defaultValue={0} />
        </div>
        <div className="field">
          <label htmlFor="inv-demand">{fl.avgDailyDemand}</label>
          <input id="inv-demand" name="avgDailyDemand" type="number" min={0} step="0.01" required className="input" defaultValue={0} />
        </div>
        <div className="field">
          <label htmlFor="inv-safety">{fl.safetyStock}</label>
          <input id="inv-safety" name="safetyStock" type="number" min={0} step="0.01" required className="input" defaultValue={0} />
        </div>
        <div className="field">
          <label htmlFor="inv-reorder">{fl.reorderPoint}</label>
          <input id="inv-reorder" name="reorderPoint" type="number" min={0} step="0.01" required className="input" defaultValue={0} />
        </div>
        <div className="field">
          <label htmlFor="inv-lead">{fl.leadTimeDays}</label>
          <input id="inv-lead" name="leadTimeDays" type="number" min={0} max={365} step={1} required className="input" defaultValue={7} />
        </div>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          <Icon name="check" size={15} />
          {pending ? '…' : inv.save}
        </button>
      </div>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/* Alert                                                                      */
/* -------------------------------------------------------------------------- */

const ALERT_TYPES = ['stockout_risk', 'overstock', 'forecast_bias', 'expiry_risk', 'data_quality'] as const
const ALERT_SEVERITIES = ['critical', 'high', 'medium', 'low'] as const
const ALERT_STATUSES = ['open', 'acknowledged', 'resolved', 'dismissed'] as const

function AlertForm({ products, locations }: { products: MasterProduct[]; locations: MasterLocation[] }) {
  const { t } = useI18n()
  const m = t.manage
  const fl = m.fieldLabels
  const a = m.alerts
  const [state, action, pending] = useActionState<ManageActionState, FormData>(saveAlertAction, undefined)

  return (
    <form action={action} className="manage-form">
      <StateBanner state={state} />
      <div className="form-grid">
        <div className="field">
          <label htmlFor="alert-type">{a.alertType}</label>
          <select id="alert-type" name="type" className="select-input" defaultValue="stockout_risk">
            {ALERT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t.labels.alertType[type]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="alert-severity">{a.alertSeverity}</label>
          <select id="alert-severity" name="severity" className="select-input" defaultValue="medium">
            {ALERT_SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {t.labels.severity[severity]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="alert-product">{fl.product}</label>
          <select id="alert-product" name="productId" className="select-input" defaultValue="">
            <option value="">{a.none}</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="alert-location">{fl.location}</label>
          <select id="alert-location" name="locationId" className="select-input" defaultValue="">
            <option value="">{a.none}</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.code})
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="alert-title">{a.alertTitle}</label>
        <input id="alert-title" name="title" className="input" required maxLength={200} />
      </div>
      <div className="field">
        <label htmlFor="alert-desc">{a.alertDesc}</label>
        <textarea id="alert-desc" name="description" className="input textarea" rows={2} maxLength={1000} />
      </div>
      <div className="field">
        <label htmlFor="alert-action">{a.alertAction}</label>
        <textarea id="alert-action" name="recommendedAction" className="input textarea" rows={2} maxLength={1000} />
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          <Icon name="plus" size={15} />
          {pending ? '…' : a.save}
        </button>
      </div>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/* Skenario                                                                   */
/* -------------------------------------------------------------------------- */

function ScenarioForm({ positions }: { positions: InventoryRecord[] }) {
  const { t } = useI18n()
  const m = t.manage
  const fl = m.fieldLabels
  const s = m.scenarios
  const [state, action, pending] = useActionState<ManageActionState, FormData>(saveScenarioAction, undefined)
  const seen = new Set<string>()
  const unique = positions.filter((pos) => {
    const key = `${pos.productId}|${pos.locationId}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const products = unique.map((pos) => ({ id: pos.productId, label: `${pos.name} (${pos.sku})` }))
  const locations = unique.map((pos) => ({ id: pos.locationId, label: `${pos.locationName} (${pos.locationCode})` }))

  return (
    <form action={action} className="manage-form">
      <StateBanner state={state} />
      <div className="form-grid">
        <div className="field">
          <label htmlFor="scenario-name">{fl.name}</label>
          <input id="scenario-name" name="name" className="input" required maxLength={160} placeholder={s.namePlaceholder} />
        </div>
        <div className="field">
          <label htmlFor="scenario-product">{fl.product}</label>
          <select id="scenario-product" name="productId" className="select-input" required defaultValue="">
            <option value="" disabled>
              {fl.product}
            </option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="scenario-location">{fl.location}</label>
          <select id="scenario-location" name="locationId" className="select-input" required defaultValue="">
            <option value="" disabled>
              {fl.location}
            </option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="scenario-promo">{fl.promoUpliftPct}</label>
          <input id="scenario-promo" name="promoUpliftPct" type="number" min={0} max={100} step={0.1} className="input" defaultValue={15} />
        </div>
        <div className="field">
          <label htmlFor="scenario-demand">{fl.demandChangePct}</label>
          <input id="scenario-demand" name="demandChangePct" type="number" min={-100} max={100} step={0.1} className="input" defaultValue={5} />
        </div>
        <div className="field">
          <label htmlFor="scenario-lead">{fl.leadTimeDeltaDays}</label>
          <input id="scenario-lead" name="leadTimeDeltaDays" type="number" min={-30} max={60} step={1} className="input" defaultValue={0} />
        </div>
        <div className="field">
          <label htmlFor="scenario-sl">{fl.serviceLevelPct}</label>
          <input id="scenario-sl" name="serviceLevelPct" type="number" min={50} max={99.99} step={0.1} className="input" defaultValue={97} />
        </div>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          <Icon name="check" size={15} />
          {pending ? '…' : s.save}
        </button>
      </div>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/* Halaman                                                                    */
/* -------------------------------------------------------------------------- */

export function ManageClient({
  products,
  locations,
  scenarios,
  positions,
  alerts,
  canManageMaster,
  canManageOps,
  today,
  initialTab,
}: ManageClientProps) {
  const { locale, t } = useI18n()
  const m = t.manage
  const fl = m.fieldLabels
  const startTab: Tab = TABS.includes(initialTab as Tab) ? (initialTab as Tab) : 'products'
  const [tab, setTab] = useState<Tab>(startTab)
  const [editProductId, setEditProductId] = useState<string | null>(null)
  const [editLocationId, setEditLocationId] = useState<string | null>(null)
  const editingProduct = products.find((p) => p.id === editProductId)
  const editingLocation = locations.find((l) => l.id === editLocationId)

  const uniquePositions = (() => {
    const map = new Map<string, InventoryRecord>()
    for (const pos of positions) map.set(`${pos.productId}|${pos.locationId}`, pos)
    return [...map.values()]
  })()

  return (
    <div className="manage">
      <div className="manage-tabs" role="tablist" aria-label={m.tabsAria}>
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`filter-chip${tab === key ? ' active' : ''}`}
            onClick={() => setTab(key)}
          >
            {m.tabs[key]}
            {key === 'products' ? <span className="count">{products.length}</span> : null}
            {key === 'locations' ? <span className="count">{locations.length}</span> : null}
            {key === 'alerts' ? <span className="count">{alerts.length}</span> : null}
            {key === 'scenarios' ? <span className="count">{scenarios.length}</span> : null}
          </button>
        ))}
      </div>

      {tab === 'products' ? (
        <div className="stack">
          <section className="card card-pad">
            <div className="card-head" style={{ padding: 0 }}>
              <div>
                <h2 className="card-title">{m.products.title}</h2>
                <p className="card-sub">{m.products.sub}</p>
              </div>
            </div>
            {canManageMaster ? (
              <>
                <h3 className="manage-subtitle">{editingProduct ? m.products.editTitle : m.products.addTitle}</h3>
                <ProductForm
                  key={editingProduct?.id ?? 'new-product'}
                  product={editingProduct}
                  onDone={() => setEditProductId(null)}
                />
                {editingProduct ? (
                  <div className="form-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditProductId(null)}>
                      {m.products.close}
                    </button>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="mt-16">
                <ReadOnlyHint text={m.errors.forbiddenMaster} />
              </div>
            )}
          </section>

          <section className="card">
            {products.length === 0 ? (
              <p className="manage-empty">{m.products.empty}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{m.products.colSku}</th>
                      <th>{m.products.colProduct}</th>
                      <th>{m.products.colBrand}</th>
                      <th>{m.products.colCategory}</th>
                      <th className="num">{m.products.colCase}</th>
                      <th className="num">{m.products.colCost}</th>
                      <th>{m.products.colStatus}</th>
                      <th>{m.products.colActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => (
                      <tr key={product.id}>
                        <td className="mono">{product.sku}</td>
                        <td>
                          <strong>{product.name}</strong>
                        </td>
                        <td>{product.brand}</td>
                        <td>{product.category}</td>
                        <td className="num">{formatNumber(product.caseSize, locale)}</td>
                        <td className="num">{formatRupiahCompact(product.unitCost, locale)}</td>
                        <td>
                          <span className={`badge ${product.isActive ? 'badge--healthy' : 'badge--neutral'}`}>
                            {product.isActive ? m.products.active : m.products.inactive}
                          </span>
                        </td>
                        <td>
                          {canManageMaster ? (
                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setEditProductId(product.id)}
                              >
                                <Icon name="edit" size={14} />
                                {m.products.edit}
                              </button>
                              <form action={toggleProductAction}>
                                <input type="hidden" name="id" value={product.id} />
                                <button type="submit" className="btn btn-ghost btn-sm">
                                  {product.isActive ? m.products.toggleDeactivate : m.products.toggleActivate}
                                </button>
                              </form>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {tab === 'locations' ? (
        <div className="stack">
          <section className="card card-pad">
            <div className="card-head" style={{ padding: 0 }}>
              <div>
                <h2 className="card-title">{m.locations.title}</h2>
                <p className="card-sub">{m.locations.sub}</p>
              </div>
            </div>
            {canManageMaster ? (
              <>
                <h3 className="manage-subtitle">{editingLocation ? m.locations.editTitle : m.locations.addTitle}</h3>
                <LocationForm
                  key={editingLocation?.id ?? 'new-location'}
                  location={editingLocation}
                  onDone={() => setEditLocationId(null)}
                />
                {editingLocation ? (
                  <div className="form-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditLocationId(null)}>
                      {m.locations.close}
                    </button>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="mt-16">
                <ReadOnlyHint text={m.errors.forbiddenMaster} />
              </div>
            )}
          </section>

          <section className="card">
            {locations.length === 0 ? (
              <p className="manage-empty">{m.locations.empty}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{m.locations.colCode}</th>
                      <th>{m.locations.colLocation}</th>
                      <th>{m.locations.colType}</th>
                      <th>{m.locations.colCity}</th>
                      <th>{m.locations.colRegion}</th>
                      <th className="num">{m.locations.colLead}</th>
                      <th>{m.locations.colStatus}</th>
                      <th>{m.locations.colActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {locations.map((location) => (
                      <tr key={location.id}>
                        <td className="mono">{location.code}</td>
                        <td>
                          <strong>{location.name}</strong>
                        </td>
                        <td>{location.type === 'dc' ? m.locations.typeDc : location.type === 'plant' ? m.locations.typePlant : m.locations.typeDistributor}</td>
                        <td>{location.city || '—'}</td>
                        <td>{location.region || '—'}</td>
                        <td className="num">{interpolate(m.locations.daysUnit, { days: location.leadTimeDays })}</td>
                        <td>
                          <span className={`badge ${location.isActive ? 'badge--healthy' : 'badge--neutral'}`}>
                            {location.isActive ? m.locations.active : m.locations.inactive}
                          </span>
                        </td>
                        <td>
                          {canManageMaster ? (
                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setEditLocationId(location.id)}
                              >
                                <Icon name="edit" size={14} />
                                {m.locations.edit}
                              </button>
                              <form action={toggleLocationAction}>
                                <input type="hidden" name="id" value={location.id} />
                                <button type="submit" className="btn btn-ghost btn-sm">
                                  {location.isActive ? m.locations.toggleDeactivate : m.locations.toggleActivate}
                                </button>
                              </form>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {tab === 'inventory' ? (
        <div className="stack">
          <section className="card card-pad">
            <div className="card-head" style={{ padding: 0 }}>
              <div>
                <h2 className="card-title">{m.inventory.title}</h2>
                <p className="card-sub">{m.inventory.sub}</p>
              </div>
            </div>
            {canManageMaster ? (
              <>
                <h3 className="manage-subtitle">{m.inventory.addTitle}</h3>
                {products.length === 0 || locations.length === 0 ? (
                  <p className="card-sub">{m.products.empty}</p>
                ) : (
                  <InventoryForm products={products} locations={locations} today={today} />
                )}
              </>
            ) : (
              <div className="mt-16">
                <ReadOnlyHint text={m.errors.forbiddenMaster} />
              </div>
            )}
          </section>

          <section className="card">
            {uniquePositions.length === 0 ? (
              <p className="manage-empty">{m.inventory.empty}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{m.inventory.colProduct}</th>
                      <th>{m.inventory.colLocation}</th>
                      <th className="num">{m.inventory.colOnHand}</th>
                      <th className="num">{m.inventory.colInTransit}</th>
                      <th className="num">{m.inventory.colDemand}</th>
                      <th className="num">{m.inventory.colSafety}</th>
                      <th className="num">{m.inventory.colReorder}</th>
                      <th className="num">{m.inventory.colLead}</th>
                      <th>{m.inventory.colSnapshot}</th>
                      <th>{m.inventory.colStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {uniquePositions.map((pos) => (
                      <tr key={pos.id}>
                        <td>
                          <strong>{pos.name}</strong>
                          <div className="cell-sub mono">{pos.sku}</div>
                        </td>
                        <td>{pos.locationName}</td>
                        <td className="num">{formatNumber(pos.onHand, locale)}</td>
                        <td className="num">{formatNumber(pos.inTransit, locale)}</td>
                        <td className="num">{formatDecimal(pos.avgDailyDemand, 1, locale)}</td>
                        <td className="num">{formatNumber(pos.safetyStock, locale)}</td>
                        <td className="num">{formatNumber(pos.reorderPoint, locale)}</td>
                        <td className="num">{interpolate(m.locations.daysUnit, { days: pos.leadTimeDays })}</td>
                        <td>{formatDateLong(pos.snapshotDate, locale)}</td>
                        <td>
                          <StatusBadge status={pos.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {tab === 'alerts' ? (
        <div className="stack">
          {canManageOps ? (
            <section className="card card-pad">
              <div className="card-head" style={{ padding: 0 }}>
                <div>
                  <h2 className="card-title">{m.alerts.title}</h2>
                  <p className="card-sub">{m.alerts.sub}</p>
                </div>
              </div>
              <h3 className="manage-subtitle">{m.alerts.addTitle}</h3>
              <AlertForm products={products} locations={locations} />
            </section>
          ) : (
            <ReadOnlyHint text={m.errors.forbiddenOps} />
          )}

          <section className="card card-pad">
            <div className="card-head" style={{ padding: 0 }}>
              <h2 className="card-title">{m.alerts.listTitle}</h2>
            </div>
            {alerts.length === 0 ? (
              <p className="manage-empty">{m.alerts.empty}</p>
            ) : (
              <div className="manage-list mt-16">
                {alerts.map((alert) => (
                  <article key={alert.id} className="manage-list-item">
                    <div className="manage-list-main">
                      <div className="row wrap">
                        <SeverityBadge severity={alert.severity} />
                        <span className="badge badge--neutral">{t.labels.alertType[alert.type as keyof typeof t.labels.alertType] ?? alert.type}</span>
                        <span className="badge badge--neutral">
                          {t.labels.alertStatus[alert.status]}
                        </span>
                      </div>
                      <strong>{alert.title}</strong>
                      {alert.description ? <p>{alert.description}</p> : null}
                      <span className="manage-list-meta">
                        {alert.skuName}
                        {alert.sku !== '—' ? ` · ${alert.sku}` : ''} · {alert.location} · {formatDateLong(alert.createdAt, locale)}
                      </span>
                    </div>
                    {canManageOps ? (
                      <form action={setAlertStatusAction} className="manage-status-form">
                        <input type="hidden" name="id" value={alert.id} />
                        <label className="sr-only" htmlFor={`alert-status-${alert.id}`}>
                          {m.alerts.statusLabel}
                        </label>
                        <select id={`alert-status-${alert.id}`} name="status" className="select-input select-input--sm" defaultValue={alert.status}>
                          {ALERT_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {t.labels.alertStatus[status]}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className="btn btn-outline btn-sm">
                          {m.alerts.statusApply}
                        </button>
                      </form>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {tab === 'scenarios' ? (
        <div className="stack">
          <section className="card card-pad">
            <div className="card-head" style={{ padding: 0 }}>
              <div>
                <h2 className="card-title">{m.scenarios.title}</h2>
                <p className="card-sub">{m.scenarios.sub}</p>
              </div>
            </div>
            {canManageOps ? (
              uniquePositions.length > 0 ? (
                <>
                  <h3 className="manage-subtitle">{m.scenarios.addTitle}</h3>
                  <ScenarioForm positions={uniquePositions} />
                </>
              ) : (
                <p className="card-sub mt-16">{m.scenarios.empty}</p>
              )
            ) : (
              <div className="mt-16">
                <ReadOnlyHint text={m.errors.forbiddenOps} />
              </div>
            )}
          </section>

          <section className="card card-pad">
            <div className="card-head" style={{ padding: 0 }}>
              <h2 className="card-title">{m.scenarios.listTitle}</h2>
            </div>
            {scenarios.length === 0 ? (
              <p className="manage-empty">{m.scenarios.empty}</p>
            ) : (
              <div className="manage-list mt-16">
                {scenarios.map((scenario) => (
                  <article key={scenario.id} className="manage-list-item">
                    <div className="manage-list-main">
                      <strong>{scenario.name}</strong>
                      <p>
                        {scenario.productName} · {scenario.locationName}
                      </p>
                      <span className="manage-list-meta">
                        {interpolate(m.scenarios.assumptionSummary, {
                          promo: formatDecimal(scenario.assumptions.promoUpliftPct ?? 0, 1, locale),
                          demand: formatDecimal(scenario.assumptions.demandChangePct ?? 0, 1, locale),
                          lead: formatNumber(scenario.assumptions.leadTimeDeltaDays ?? 0, locale),
                          sl: formatDecimal(scenario.assumptions.serviceLevelPct ?? 97, 1, locale),
                        })}
                      </span>
                      <span className="manage-list-meta">
                        {interpolate(m.scenarios.resultSummary, {
                          order: formatNumber(scenario.result.orderQty ?? 0, locale),
                          base: formatNumber(scenario.result.baselineOrderQty ?? 0, locale),
                          risk: formatDecimal(scenario.result.stockoutRiskPct ?? 0, 1, locale),
                        })}
                        {scenario.result.orderValue ? ` · ${formatRupiahCompact(scenario.result.orderValue, locale)}` : ''}
                      </span>
                      <span className="manage-list-meta">
                        {formatDateLong(scenario.createdAt, locale)}
                        {scenario.createdBy ? ` · ${scenario.createdBy}` : ''}
                      </span>
                    </div>
                    {canManageOps ? (
                      <form action={deleteScenarioAction}>
                        <input type="hidden" name="id" value={scenario.id} />
                        <button type="submit" className="btn btn-ghost btn-sm" aria-label={`${m.scenarios.delete} ${scenario.name}`}>
                          <Icon name="trash" size={14} />
                          {m.scenarios.delete}
                        </button>
                      </form>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  )
}
