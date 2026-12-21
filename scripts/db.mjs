#!/usr/bin/env node
/**
 * Utilitas database Neon (Lakebase Postgres).
 *
 *   node scripts/db.mjs migrate   -> jalankan db/migrations/*.sql (urut nama)
 *   node scripts/db.mjs seed      -> jalankan db/seed.sql
 *
 * Membutuhkan DATABASE_URL di environment / .env.local (lihat .env.example).
 * Script ini TIDAK pernah dijalankan di browser dan tidak di-bundle ke klien.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { neon } from '@neondatabase/serverless'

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

const databaseUrl = (process.env.DATABASE_URL ?? '').trim()
if (!databaseUrl) {
  console.error('DATABASE_URL belum diisi. Salin .env.example ke .env.local lalu isi connection string Neon.')
  process.exit(1)
}

/** Pisahkan file SQL menjadi statement top-level; hormati string, komentar, dan dollar-quote. */
function splitStatements(sql) {
  const statements = []
  let current = ''
  let i = 0
  let mode = 'code' // code | line-comment | block-comment | single | double | dollar
  let dollarTag = ''
  while (i < sql.length) {
    const ch = sql[i]
    const next = sql[i + 1]
    if (mode === 'code') {
      if (ch === '-' && next === '-') {
        mode = 'line-comment'
        current += ch + next
        i += 2
        continue
      }
      if (ch === '/' && next === '*') {
        mode = 'block-comment'
        current += ch + next
        i += 2
        continue
      }
      if (ch === "'") {
        mode = 'single'
        current += ch
        i += 1
        continue
      }
      if (ch === '"') {
        mode = 'double'
        current += ch
        i += 1
        continue
      }
      if (ch === '$') {
        const tag = sql.slice(i).match(/^\$[A-Za-z_0-9]*\$/)?.[0]
        if (tag) {
          mode = 'dollar'
          dollarTag = tag
          current += tag
          i += tag.length
          continue
        }
      }
      if (ch === ';') {
        if (current.trim()) statements.push(current.trim())
        current = ''
        i += 1
        continue
      }
      current += ch
      i += 1
      continue
    }
    if (mode === 'line-comment') {
      current += ch
      if (ch === '\n') mode = 'code'
      i += 1
      continue
    }
    if (mode === 'block-comment') {
      current += ch
      if (ch === '*' && next === '/') {
        current += next
        i += 2
        mode = 'code'
        continue
      }
      i += 1
      continue
    }
    if (mode === 'single') {
      current += ch
      if (ch === "'" && next === "'") {
        current += next
        i += 2
        continue
      }
      if (ch === "'") mode = 'code'
      i += 1
      continue
    }
    if (mode === 'double') {
      current += ch
      if (ch === '"') mode = 'code'
      i += 1
      continue
    }
    if (mode === 'dollar') {
      if (sql.startsWith(dollarTag, i)) {
        current += dollarTag
        i += dollarTag.length
        mode = 'code'
        continue
      }
      current += ch
      i += 1
    }
  }
  if (current.trim()) statements.push(current.trim())
  return statements
}

async function runFile(sql, label) {
  const statements = splitStatements(sql)
  if (statements.length === 0) return
  const plain = neon(databaseUrl)
  // Kirim per batch agar payload tidak terlalu besar.
  const batchSize = 25
  for (let offset = 0; offset < statements.length; offset += batchSize) {
    const batch = statements.slice(offset, offset + batchSize)
    await plain.transaction(batch.map((statement) => plain.query(statement)))
  }
  console.log(`OK  ${label} (${statements.length} statement)`)
}

const command = process.argv[2]

if (command === 'migrate') {
  const dir = path.join(root, 'db', 'migrations')
  const files = readdirSync(dir).filter((file) => file.endsWith('.sql')).sort()
  for (const file of files) {
    await runFile(readFileSync(path.join(dir, file), 'utf8'), `migrations/${file}`)
  }
} else if (command === 'seed') {
  await runFile(readFileSync(path.join(root, 'db', 'seed.sql'), 'utf8'), 'seed.sql')
} else {
  console.log('Pemakaian: node scripts/db.mjs <migrate|seed>')
  process.exit(command ? 1 : 0)
}
