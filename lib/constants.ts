/** Nama cookie penanda sesi demo (HttpOnly, diatur oleh server action). */
export const DEMO_COOKIE = 'ssai_demo'

/** Nama cookie sesi login mode live (HttpOnly, berisi token acak; hash-nya disimpan di database). */
export const SESSION_COOKIE = 'ssai_session'

/** Umur sesi login & demo: 8 jam. */
export const SESSION_TTL_SECONDS = 60 * 60 * 8

export const DEMO_VIEWER = {
  id: 'demo-user',
  email: 'demo@smartstock.local',
  name: 'Rani Pratama',
  role: 'planner' as const,
  mode: 'demo' as const,
  initials: 'RP',
}

export const ROLE_LABEL: Record<string, string> = {
  planner: 'Demand Planner',
  manager: 'Supply Chain Manager',
  admin: 'Administrator',
  viewer: 'Viewer',
}

export const STATUS_LABEL: Record<string, string> = {
  critical: 'Kritis',
  low: 'Rendah',
  healthy: 'Sehat',
  overstock: 'Overstock',
}

export const SEVERITY_LABEL: Record<string, string> = {
  critical: 'Kritis',
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
}

export const ALERT_TYPE_LABEL: Record<string, string> = {
  stockout_risk: 'Risiko stockout',
  overstock: 'Overstock',
  forecast_bias: 'Bias forecast',
  expiry_risk: 'Risiko kedaluwarsa',
  data_quality: 'Kualitas data',
}

export const SOURCE_STATUS_LABEL: Record<string, string> = {
  connected: 'Terhubung',
  pending: 'Menunggu',
  degraded: 'Terganggu',
}
