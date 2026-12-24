import type { ReactNode } from 'react'
import { AdminShell } from '@/components/admin/shell'
import { requireAdmin } from '@/lib/auth'

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const viewer = await requireAdmin()
  return <AdminShell viewer={viewer}>{children}</AdminShell>
}
