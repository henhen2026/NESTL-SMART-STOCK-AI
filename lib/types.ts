export type Role = 'planner' | 'manager' | 'admin' | 'viewer'
export type ViewMode = 'demo' | 'live'

export type Viewer = {
  id: string
  email: string
  name: string
  role: Role
  mode: ViewMode
  initials: string
}

export type InventoryStatus = 'critical' | 'low' | 'healthy' | 'overstock'
export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low'
export type AlertStatus = 'open' | 'acknowledged' | 'resolved' | 'dismissed'
export type DataSourceStatus = 'connected' | 'pending' | 'degraded'

export type InventoryRecord = {
  id: string
  productId: string
  sku: string
  name: string
  brand: string
  category: string
  caseSize: number
  shelfLifeDays: number | null
  unitCost: number
  locationId: string
  locationCode: string
  locationName: string
  locationType: string
  city: string
  region: string
  onHand: number
  inTransit: number
  avgDailyDemand: number
  safetyStock: number
  reorderPoint: number
  leadTimeDays: number
  daysOfCover: number
  status: InventoryStatus
  suggestedOrder: number
  orderByDate: string | null
  rationale: string
  snapshotDate: string
}

export type ForecastPoint = {
  week: string
  label: string
  actual: number | null
  p10: number | null
  p50: number | null
  p90: number | null
  promo: boolean
}

export type Driver = { factor: string; impact: string }

export type SkuForecast = {
  skuId: string
  sku: string
  name: string
  brand: string
  category: string
  locationName: string
  series: ForecastPoint[]
  drivers: Driver[]
  modelVersion: string
  mape: number
  wmape: number
  bias: number | null
  confidence: 'high' | 'medium' | 'low'
}

export type ModelMetric = {
  model: string
  wmape: number
  bias: number
  pinball: number
  note: string
}

export type Kpi = {
  id: string
  label: string
  value: string
  unit: string
  delta: string
  trend: 'up' | 'down' | 'flat'
  positive: boolean
  hint: string
}

export type AlertItem = {
  id: string
  type: string
  severity: AlertSeverity
  status: AlertStatus
  title: string
  description: string
  recommendedAction: string
  sku: string
  skuName: string
  location: string
  createdAt: string
}

export type DataSourceItem = {
  name: string
  kind: string
  status: DataSourceStatus
  lastSyncedAt: string | null
  freshnessSla: string
  notes: string
}

export type DashboardData = {
  source: 'demo' | 'supabase'
  isDemo: boolean
  snapshotDate: string
  kpis: Kpi[]
  inventory: InventoryRecord[]
  recommendations: InventoryRecord[]
  portfolioSeries: ForecastPoint[]
  portfolioDrivers: Driver[]
  skuForecasts: SkuForecast[]
  alerts: AlertItem[]
  dataSources: DataSourceItem[]
  countByStatus: Record<InventoryStatus, number>
  valueByStatus: Record<InventoryStatus, number>
  modelMetrics: ModelMetric[]
}
