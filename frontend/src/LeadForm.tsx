import { useState, type FormEvent } from 'react'
import toast from 'react-hot-toast'
import {
  ApiError,
  STATUSES,
  createLead,
  statusLabel,
  type FieldErrors,
  type Lead,
  type NewLead,
} from './api'

const empty: NewLead = { name: '', email: '', phone: '', status: 'new' }

interface Props {
  onCreated: (lead: Lead) => void
  onCancel: () => void
}

export default function LeadForm({ onCreated, onCancel }: Props) {
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    toast.dismiss()
    try {
      const lead = await createLead(form)
      setForm(empty)
      onCreated(lead)
    } catch (err) {
      const fields = err instanceof ApiError ? err.fields : {}
      setErrors(fields)
      const messages = Object.values(fields)
      if (messages.length === 0) {
        toast.error('Could not save the lead. Please try again.')
      } else {
        toast.error(messages.length === 1 ? messages[0] : 'Please fix the highlighted fields')
      }
    } finally {
      setSaving(false)
    }
  }

  function field(name: 'name' | 'email' | 'phone', label: string, type: string, example: string) {
    return (
      <div className="field">
        <label htmlFor={name}>{label}</label>
        <input
          id={name}
          type={type}
          placeholder={example}
          value={form[name]}
          onChange={(e) => {
            setForm({ ...form, [name]: e.target.value })
            setErrors({ ...errors, [name]: undefined })
          }}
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
    <form className="lead-form" onSubmit={handleSubmit} noValidate>
      <div className="form-top">
        <h2 id="dialog-title">New lead</h2>
        <div className="preview" aria-hidden="true">
          <strong>{form.name || 'Full name'}</strong>
          <span>{form.email || 'Email address'}</span>
          <span>{form.phone || 'Phone number'}</span>
          <span className={`tag ${form.status}`}>{statusLabel(form.status)}</span>
        </div>
      </div>

      <div className="fields">
        {field('name', 'Name', 'text', 'Asha Rao')}
        {field('email', 'Email', 'email', 'asha@company.com')}
        {field('phone', 'Phone', 'tel', '+91 98765 43210')}
        <fieldset className="field">
          <legend>Status</legend>
          <div className="choices">
            {STATUSES.map((s) => (
              <label key={s} className={s}>
                <input
                  type="radio"
                  name="status"
                  checked={form.status === s}
                  onChange={() => setForm({ ...form, status: s })}
                />
                {statusLabel(s)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="actions">
        <button type="button" className="ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="primary" disabled={saving}>
          {saving ? 'Saving…' : 'Add lead'}
        </button>
      </div>
    </form>
  )
}
