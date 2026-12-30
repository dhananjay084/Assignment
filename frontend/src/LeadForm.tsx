import { useState, type FormEvent } from 'react'
import { ApiError, STATUSES, createLead, type FieldErrors, type NewLead, type Status } from './api'

const empty: NewLead = { name: '', email: '', phone: '', status: 'new' }

export default function LeadForm({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    setFormError('')
    try {
      await createLead(form)
      setForm(empty)
      onCreated()
    } catch (err) {
      const fields = err instanceof ApiError ? err.fields : {}
      setErrors(fields)
      if (Object.keys(fields).length === 0) {
        setFormError('Could not save the lead, please try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  function field(name: 'name' | 'email' | 'phone', label: string, type: string) {
    return (
      <div className="field">
        <label htmlFor={name}>{label}</label>
        <input
          id={name}
          type={type}
          value={form[name]}
          onChange={(e) => setForm({ ...form, [name]: e.target.value })}
          aria-invalid={!!errors[name]}
          aria-describedby={errors[name] ? `${name}-error` : undefined}
        />
        {errors[name] && (
          <p className="error" id={`${name}-error`}>
            {errors[name]}
          </p>
        )}
      </div>
    )
  }

  // noValidate: the API owns validation, so the messages come from one place
  return (
    <form className="card lead-form" onSubmit={handleSubmit} noValidate>
      <h2>Add lead</h2>
      {field('name', 'Name', 'text')}
      {field('email', 'Email', 'email')}
      {field('phone', 'Phone', 'tel')}
      <div className="field">
        <label htmlFor="status">Status</label>
        <select
          id="status"
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value as Status })}
        >
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {formError && (
        <p className="error" role="alert">
          {formError}
        </p>
      )}
      <button type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Add lead'}
      </button>
    </form>
  )
}
