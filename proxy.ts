import { NextResponse, type NextRequest } from 'next/server'
import { DEMO_COOKIE, SESSION_COOKIE } from '@/lib/constants'
import { isDatabaseConfigured } from '@/lib/env'

/**
 * Proxy Next.js 16 (pengganti middleware.ts).
 * Tugas: optimistic redirect berdasarkan keberadaan cookie sesi.
 * Otorisasi sebenarnya tetap diverifikasi di DAL (lib/auth.ts) yang mengecek
 * token sesi ke database Neon pada setiap request.
 */
export function proxy(request: NextRequest) {
  const isDemo = request.cookies.get(DEMO_COOKIE)?.value === '1'
  const hasSession = isDatabaseConfigured() && Boolean(request.cookies.get(SESSION_COOKIE)?.value)
  const isAuthed = hasSession || isDemo
  const { pathname, search } = request.nextUrl
  const isSection = pathname === '/dashboard' || pathname.startsWith('/dashboard/')
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')

  if ((isSection || isAdmin) && !isAuthed) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = ''
    url.searchParams.set('next', `${pathname}${search}`)
    return NextResponse.redirect(url)
  }

  // /login ditangani halaman login (redirect sesuai peran: admin → /admin, lainnya → /dashboard).
  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Jalankan di semua rute kecuali aset statis & gambar.
     * API health tetap diproses agar tidak ada redirect tak sengaja.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map)$).*)',
  ],
}
