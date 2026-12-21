import { NextResponse } from 'next/server'
import { appName, isDatabaseConfigured } from '@/lib/env'

export const dynamic = 'force-dynamic'

/**
 * Health check publik. Tidak pernah mengembalikan nilai env, hanya status konfigurasi.
 */
export function GET() {
  const configured = isDatabaseConfigured()
  return NextResponse.json(
    {
      status: 'ok',
      app: appName,
      mode: configured ? 'live' : 'demo',
      database: configured ? 'configured' : 'demo',
      time: new Date().toISOString(),
    },
    {
      headers: { 'Cache-Control': 'no-store' },
    },
  )
}
