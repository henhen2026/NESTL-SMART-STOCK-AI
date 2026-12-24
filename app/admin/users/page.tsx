import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/auth'
import { getAdminUsers } from '@/lib/data/admin'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'
import { AdminUsersClient } from './users-client'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.admin.topbar.usersTitle,
    description: t.admin.topbar.usersSub,
  }
}

export default async function AdminUsersPage() {
  const viewer = await requireAdmin()
  const users = await getAdminUsers(viewer)
  return <AdminUsersClient users={users} currentUserId={viewer.id} />
}
