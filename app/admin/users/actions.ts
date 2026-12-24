'use server'

import { revalidatePath } from 'next/cache'
import { getViewer } from '@/lib/auth'
import { getSql } from '@/lib/db'
import { isDatabaseConfigured } from '@/lib/env'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'
import { hashPassword } from '@/lib/password'
import type { Role, Viewer } from '@/lib/types'

export type AdminUserActionState = { ok?: string; error?: string } | undefined

type Sql = ReturnType<typeof getSql>
type Dictionary = ReturnType<typeof getDictionary>

const ROLES: readonly Role[] = ['planner', 'manager', 'admin', 'viewer']
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Guard =
  | { ok: false; error: string }
  | { ok: true; viewer: Viewer; t: Dictionary; sql: Sql }

async function guard(): Promise<Guard> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const errors = t.admin.users.errors
  const viewer = await getViewer()
  if (!viewer) return { ok: false, error: errors.notLoggedIn }
  if (viewer.role !== 'admin') return { ok: false, error: errors.forbidden }
  if (viewer.mode !== 'live' || !isDatabaseConfigured()) return { ok: false, error: errors.demoReadOnly }
  return { ok: true, viewer, t, sql: getSql() }
}

function text(formData: FormData, key: string, max = 240): string {
  const raw = formData.get(key)
  return typeof raw === 'string' ? raw.trim().slice(0, max) : ''
}

function pgCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) return String((error as { code: unknown }).code)
  return ''
}

function refresh() {
  revalidatePath('/admin', 'layout')
  revalidatePath('/dashboard', 'layout')
}

async function audit(
  sql: Sql,
  actorId: string,
  action: string,
  entity: string,
  entityId: string | null,
  metadata: Record<string, unknown>,
) {
  try {
    await sql`
      insert into public.audit_logs (user_id, action, entity, entity_id, metadata)
      values (${actorId}, ${action}, ${entity}, ${entityId}, ${JSON.stringify(metadata)}::jsonb)
    `
  } catch {
    // Audit tidak boleh menggagalkan perubahan utama.
  }
}

async function otherActiveAdminCount(sql: Sql, excludeId: string): Promise<number> {
  const rows = (await sql`
    select count(*)::int as total
    from public.app_users
    where role = 'admin'::public.user_role and is_active = true and id <> ${excludeId}
  `) as unknown as Array<{ total: number }>
  return Number(rows[0]?.total ?? 0)
}

/* -------------------------------------------------------------------------- */
/* Buat pengguna                                                              */
/* -------------------------------------------------------------------------- */

export async function createUserAction(
  _prev: AdminUserActionState,
  formData: FormData,
): Promise<AdminUserActionState> {
  const g = await guard()
  if (!g.ok) return { error: g.error }
  const { t, sql, viewer } = g
  const errors = t.admin.users.errors

  const email = text(formData, 'email', 160).toLowerCase()
  const name = text(formData, 'name', 160)
  const role = text(formData, 'role', 20) as Role
  const password = String(formData.get('password') ?? '')

  if (!EMAIL_PATTERN.test(email)) return { error: errors.invalidEmail }
  if (!name) return { error: errors.requiredName }
  if (!(ROLES as readonly string[]).includes(role)) return { error: errors.invalidRole }
  if (password.length < 8) return { error: errors.passwordShort }

  try {
    const passwordHash = await hashPassword(password)
    const rows = (await sql`
      insert into public.app_users (email, password_hash, full_name, role)
      values (${email}, ${passwordHash}, ${name}, ${role}::public.user_role)
      returning id
    `) as unknown as Array<{ id: string }>
    const id = rows[0]?.id ?? null
    if (!id) return { error: errors.generic }
    await audit(sql, viewer.id, 'create', 'user', id, { email, role })
    refresh()
    return { ok: t.admin.users.createSuccess }
  } catch (error) {
    if (pgCode(error) === '23505') return { error: errors.duplicate }
    return { error: errors.generic }
  }
}

/* -------------------------------------------------------------------------- */
/* Ubah pengguna                                                              */
/* -------------------------------------------------------------------------- */

export async function updateUserAction(
  _prev: AdminUserActionState,
  formData: FormData,
): Promise<AdminUserActionState> {
  const g = await guard()
  if (!g.ok) return { error: g.error }
  const { t, sql, viewer } = g
  const errors = t.admin.users.errors

  const id = text(formData, 'id', 60)
  const name = text(formData, 'name', 160)
  const role = text(formData, 'role', 20) as Role
  const active = formData.get('isActive') === '1'
  const password = String(formData.get('password') ?? '')

  if (!UUID_RE.test(id)) return { error: errors.notFound }
  if (!name) return { error: errors.requiredName }
  if (!(ROLES as readonly string[]).includes(role)) return { error: errors.invalidRole }
  if (password !== '' && password.length < 8) return { error: errors.passwordShort }

  try {
    const targetRows = (await sql`
      select id, email, role, is_active from public.app_users where id = ${id} limit 1
    `) as unknown as Array<{ id: string; email: string; role: string; is_active: boolean }>
    const target = targetRows[0]
    if (!target) return { error: errors.notFound }

    const isSelf = target.id === viewer.id
    if (isSelf && (role !== 'admin' || !active)) return { error: errors.selfChange }
    if (target.role === 'admin' && target.is_active && (role !== 'admin' || !active)) {
      if ((await otherActiveAdminCount(sql, id)) === 0) return { error: errors.lastAdmin }
    }

    if (password !== '') {
      const passwordHash = await hashPassword(password)
      await sql`
        update public.app_users
        set full_name = ${name}, role = ${role}::public.user_role, is_active = ${active},
            password_hash = ${passwordHash}
        where id = ${id}
      `
      if (!isSelf) {
        await sql`delete from public.user_sessions where user_id = ${id}`
      }
    } else {
      await sql`
        update public.app_users
        set full_name = ${name}, role = ${role}::public.user_role, is_active = ${active}
        where id = ${id}
      `
    }

    await audit(sql, viewer.id, 'update', 'user', id, {
      email: target.email,
      role,
      isActive: active,
      passwordReset: password !== '',
    })
    refresh()
    return { ok: t.admin.users.updateSuccess }
  } catch {
    return { error: errors.generic }
  }
}

/* -------------------------------------------------------------------------- */
/* Hapus pengguna                                                             */
/* -------------------------------------------------------------------------- */

export async function deleteUserAction(formData: FormData): Promise<void> {
  const g = await guard()
  if (!g.ok) return
  const { sql, viewer } = g
  const id = text(formData, 'id', 60)
  if (!UUID_RE.test(id) || id === viewer.id) return

  try {
    const targetRows = (await sql`
      select id, email, role, is_active from public.app_users where id = ${id} limit 1
    `) as unknown as Array<{ id: string; email: string; role: string; is_active: boolean }>
    const target = targetRows[0]
    if (!target) return
    if (target.role === 'admin' && target.is_active) {
      if ((await otherActiveAdminCount(sql, id)) === 0) return
    }
    await sql`delete from public.app_users where id = ${id}`
    await audit(sql, viewer.id, 'delete', 'user', id, { email: target.email, role: target.role })
    refresh()
  } catch {
    // Abaikan: UI akan menampilkan daftar terbaru dari server.
  }
}
