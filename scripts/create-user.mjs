#!/usr/bin/env node
/**
 * Membuat / memperbarui pengguna login mode live di Neon.
 *
 *   node scripts/create-user.mjs <email> <password> [nama] [role]
 *
 * role: planner | manager | admin | viewer (default: planner)
 * Membutuhkan DATABASE_URL di environment / .env.local.
 */
import { randomBytes, scrypt as scryptCallback } from 'node:crypto'
import { promisify } from 'node:util'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { neon } from '@neondatabase/serverless'

const scrypt = promisify(scryptCallback)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function loadEnvFile(file) {
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
    if (!match) continue
    let value = match[2].trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (!(match[1] in process.env)) process.env[match[1]] = value
  }
}

loadEnvFile(path.join(root, '.env.local'))
loadEnvFile(path.join(root, '.env'))

const [emailArg, password, nameArg, roleArg = 'planner'] = process.argv.slice(2)
const email = (emailArg ?? '').trim().toLowerCase()
const ROLES = ['planner', 'manager', 'admin', 'viewer']
const role = ROLES.includes(roleArg) ? roleArg : 'planner'
const fullName = (nameArg ?? '').trim() || email.split('@')[0]

if (!email || !password) {
  console.error('Pemakaian: node scripts/create-user.mjs <email> <password> [nama] [role]')
  process.exit(1)
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Format email tidak valid.')
  process.exit(1)
}
if (password.length < 8) {
  console.error('Password minimal 8 karakter.')
  process.exit(1)
}

const databaseUrl = (process.env.DATABASE_URL ?? '').trim()
if (!databaseUrl) {
  console.error('DATABASE_URL belum diisi di .env.local.')
  process.exit(1)
}

const salt = randomBytes(16)
const derived = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 })
const hash = ['scrypt', 16384, 8, 1, salt.toString('base64url'), derived.toString('base64url')].join('$')

const sql = neon(databaseUrl)
await sql`
  insert into public.app_users (email, password_hash, full_name, role)
  values (${email}, ${hash}, ${fullName}, ${role}::public.user_role)
  on conflict (email) do update
    set password_hash = excluded.password_hash,
        full_name = excluded.full_name,
        role = excluded.role,
        is_active = true
`
console.log(`OK  pengguna ${email} (${role}) tersimpan.`)
