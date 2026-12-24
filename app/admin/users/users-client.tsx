'use client'

import { useActionState, useCallback, useEffect, useState } from 'react'
import { Icon } from '@/components/icons'
import type { AdminUser } from '@/lib/data/admin'
import { formatDateShort } from '@/lib/format'
import { interpolate } from '@/lib/i18n/format'
import { useI18n } from '@/lib/i18n/provider'
import type { Role } from '@/lib/types'
import {
  createUserAction,
  deleteUserAction,
  updateUserAction,
  type AdminUserActionState,
} from './actions'

const ROLES: Role[] = ['planner', 'manager', 'admin', 'viewer']

const ROLE_TONE: Record<Role, string> = {
  admin: 'badge--ink',
  manager: 'badge--ok',
  planner: 'badge--lime',
  viewer: 'badge--neutral',
}

function StateBanner({ state }: { state: AdminUserActionState }) {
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

/* -------------------------------------------------------------------------- */
/* Form tambah pengguna                                                       */
/* -------------------------------------------------------------------------- */

function CreateForm({
  onDone,
  onCancel,
}: {
  onDone: (message: string) => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  const u = t.admin.users
  const [state, action, pending] = useActionState<AdminUserActionState, FormData>(createUserAction, undefined)

  useEffect(() => {
    if (state?.ok) onDone(state.ok)
  }, [state, onDone])

  return (
    <form action={action} className="manage-form">
      <StateBanner state={state} />
      <div className="form-grid">
        <div className="field">
          <label htmlFor="create-user-name">{u.fieldName}</label>
          <input id="create-user-name" name="name" className="input" required maxLength={160} autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="create-user-email">{u.fieldEmail}</label>
          <input
            id="create-user-email"
            name="email"
            type="email"
            className="input"
            required
            maxLength={160}
            autoComplete="off"
            placeholder="nama@domain.com"
          />
        </div>
        <div className="field">
          <label htmlFor="create-user-role">{u.fieldRole}</label>
          <select id="create-user-role" name="role" className="select-input" defaultValue="planner">
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {t.labels.role[role] ?? role}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="create-user-password">{u.fieldPassword}</label>
          <input
            id="create-user-password"
            name="password"
            type="password"
            className="input"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder={u.fieldPasswordHint}
          />
        </div>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          <Icon name="plus" size={15} />
          {pending ? u.saving : u.create}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          {u.cancel}
        </button>
      </div>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/* Form ubah pengguna                                                         */
/* -------------------------------------------------------------------------- */

function EditForm({
  user,
  isSelf,
  onDone,
  onCancel,
}: {
  user: AdminUser
  isSelf: boolean
  onDone: (message: string) => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  const u = t.admin.users
  const [state, action, pending] = useActionState<AdminUserActionState, FormData>(updateUserAction, undefined)

  useEffect(() => {
    if (state?.ok) onDone(state.ok)
  }, [state, onDone])

  return (
    <form action={action} className="manage-form">
      <input type="hidden" name="id" value={user.id} />
      <StateBanner state={state} />
      {isSelf ? <div className="form-note">{u.selfNote}</div> : null}
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`edit-user-${user.id}-name`}>{u.fieldName}</label>
          <input
            id={`edit-user-${user.id}-name`}
            name="name"
            className="input"
            required
            maxLength={160}
            defaultValue={user.name}
          />
        </div>
        <div className="field">
          <label htmlFor={`edit-user-${user.id}-email`}>{u.fieldEmail}</label>
          <input
            id={`edit-user-${user.id}-email`}
            className="input"
            type="email"
            disabled
            defaultValue={user.email}
          />
        </div>
        <div className="field">
          <label htmlFor={`edit-user-${user.id}-role`}>{u.fieldRole}</label>
          {isSelf ? <input type="hidden" name="role" value={user.role} /> : null}
          <select
            id={`edit-user-${user.id}-role`}
            name={isSelf ? undefined : 'role'}
            className="select-input"
            disabled={isSelf}
            defaultValue={user.role}
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {t.labels.role[role] ?? role}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`edit-user-${user.id}-password`}>{u.fieldPasswordEdit}</label>
          <input
            id={`edit-user-${user.id}-password`}
            name="password"
            type="password"
            className="input"
            minLength={8}
            autoComplete="new-password"
            placeholder={u.fieldPasswordHint}
          />
        </div>
      </div>
      {isSelf ? (
        <>
          <input type="hidden" name="isActive" value="1" />
          <label className="check-field" htmlFor={`edit-user-${user.id}-active`}>
            <input id={`edit-user-${user.id}-active`} type="checkbox" checked disabled readOnly />
            <span>{u.fieldActive}</span>
          </label>
        </>
      ) : (
        <label className="check-field" htmlFor={`edit-user-${user.id}-active`}>
          <input
            id={`edit-user-${user.id}-active`}
            type="checkbox"
            name="isActive"
            value="1"
            defaultChecked={user.isActive}
          />
          <span>{u.fieldActive}</span>
        </label>
      )}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          <Icon name="check" size={15} />
          {pending ? u.saving : u.save}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          {u.cancel}
        </button>
      </div>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/* Halaman pengguna                                                           */
/* -------------------------------------------------------------------------- */

export function AdminUsersClient({
  users,
  currentUserId,
}: {
  users: AdminUser[]
  currentUserId: string
}) {
  const { t, locale } = useI18n()
  const u = t.admin.users
  const [showCreate, setShowCreate] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [flash, setFlash] = useState<string | null>(null)

  const editing = editingId ? users.find((user) => user.id === editingId) ?? null : null

  const handleDone = useCallback((message: string) => {
    setFlash(message)
    setShowCreate(false)
    setEditingId(null)
  }, [])

  const handleCancel = useCallback(() => {
    setShowCreate(false)
    setEditingId(null)
  }, [])

  const openCreate = () => {
    setFlash(null)
    setEditingId(null)
    setShowCreate((value) => !value)
  }

  const openEdit = (id: string) => {
    setFlash(null)
    setShowCreate(false)
    setEditingId((value) => (value === id ? null : id))
  }

  return (
    <div className="stack">
      {flash ? (
        <div className="form-success" role="status">
          <Icon name="check" size={16} />
          <span>{flash}</span>
        </div>
      ) : null}

      {showCreate ? (
        <article className="card card-pad">
          <div className="card-head" style={{ padding: 0 }}>
            <div>
              <h2 className="card-title">{u.addTitle}</h2>
              <p className="card-sub">{u.addSub}</p>
            </div>
          </div>
          <CreateForm onDone={handleDone} onCancel={handleCancel} />
        </article>
      ) : null}

      {editing ? (
        <article className="card card-pad">
          <div className="card-head" style={{ padding: 0 }}>
            <div>
              <h2 className="card-title">
                {u.editTitle}: {editing.name}
              </h2>
              <p className="card-sub">{u.editSub}</p>
            </div>
          </div>
          <EditForm
            key={editing.id}
            user={editing}
            isSelf={editing.id === currentUserId}
            onDone={handleDone}
            onCancel={handleCancel}
          />
        </article>
      ) : null}

      <article className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">{u.title}</h2>
            <p className="card-sub">{u.sub}</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <Icon name={showCreate ? 'close' : 'plus'} size={15} />
            {showCreate ? u.hideCreate : u.showCreate}
          </button>
        </div>

        {users.length === 0 ? (
          <div className="manage-empty">{u.empty}</div>
        ) : (
          <div className="table-wrap mt-12">
            <table className="data-table admin-users-table">
              <thead>
                <tr>
                  <th>{u.colUser}</th>
                  <th>{u.colRole}</th>
                  <th>{u.colStatus}</th>
                  <th>{u.colCreated}</th>
                  <th style={{ textAlign: 'right' }}>{u.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isSelf = user.id === currentUserId
                  const isEditing = editingId === user.id
                  return (
                    <tr key={user.id}>
                      <td>
                        <span className="cell-main">
                          {user.name}
                          {isSelf ? (
                            <span className="badge badge--lime" style={{ marginLeft: 6 }}>
                              {u.you}
                            </span>
                          ) : null}
                        </span>
                        <span className="cell-sku">{user.email}</span>
                      </td>
                      <td>
                        <span className={`badge ${ROLE_TONE[user.role]}`}>
                          {t.labels.role[user.role] ?? user.role}
                        </span>
                      </td>
                      <td>
                        {user.isActive ? (
                          <span className="badge badge--ok">
                            <span className="dot" />
                            {u.active}
                          </span>
                        ) : (
                          <span className="badge badge--neutral">
                            <span className="dot" />
                            {u.inactive}
                          </span>
                        )}
                      </td>
                      <td className="nowrap muted">{formatDateShort(user.createdAt, locale)}</td>
                      <td>
                        <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openEdit(user.id)}
                            aria-expanded={isEditing}
                          >
                            <Icon name="edit" size={15} />
                            {u.edit}
                          </button>
                          {isSelf ? null : (
                            <form
                              action={deleteUserAction}
                              onSubmit={(event) => {
                                if (!window.confirm(interpolate(u.deleteConfirm, { email: user.email }))) {
                                  event.preventDefault()
                                }
                              }}
                            >
                              <input type="hidden" name="id" value={user.id} />
                              <button
                                type="submit"
                                className="btn btn-ghost btn-sm"
                                aria-label={`${u.delete} ${user.name}`}
                              >
                                <Icon name="trash" size={15} />
                                {u.delete}
                              </button>
                            </form>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  )
}
