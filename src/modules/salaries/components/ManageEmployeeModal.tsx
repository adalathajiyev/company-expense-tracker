import { Plus, UserRound, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { formatDate, getBusinessDate } from '../../../lib/businessDate'
import type { Employee, EmployeeChanges } from '../types'

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'AZN' })

interface Props {
  employee: Employee
  saving: boolean
  error: string
  onClose: () => void
  onAddRate: () => void
  onSubmit: (changes: EmployeeChanges) => Promise<void>
}

export function ManageEmployeeModal({ employee, saving, error, onClose, onAddRate, onSubmit }: Props) {
  const [name, setName] = useState(employee.name)
  const [active, setActive] = useState(employee.active)
  const trimmedName = name.trim()
  const nameChanged = trimmedName !== employee.name
  const statusChanged = active !== employee.active
  const hasChanges = nameChanged || statusChanged
  const today = getBusinessDate()
  const currentRateId = employee.rates.find((rate) => rate.effective_from <= today)?.id

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!trimmedName || !hasChanges || saving) return
    const changes: EmployeeChanges = {}
    if (nameChanged) changes.name = trimmedName
    if (statusChanged) changes.active = active
    await onSubmit(changes)
  }

  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}>
    <div className="modal employee-modal" role="dialog" aria-modal="true" aria-labelledby="manage-employee-title" onKeyDown={(event) => event.key === 'Escape' && !saving && onClose()}>
      <div className="modal-head">
        <div><span className="modal-icon"><UserRound size={20} /></span><div><h3 id="manage-employee-title">{employee.name}</h3></div></div>
        <button type="button" className="icon-button" aria-label="Close employee details" disabled={saving} onClick={onClose}><X size={19} /></button>
      </div>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label>Name<input autoFocus required value={name} disabled={saving} onChange={(event) => setName(event.target.value)} /></label>
          <label>Status<select value={active ? 'active' : 'inactive'} disabled={saving} aria-describedby="employee-status-help" onChange={(event) => setActive(event.target.value === 'active')}>
            <option value="active">Active</option><option value="inactive">Inactive</option>
          </select></label>
          <p id="employee-status-help" className="wide employee-field-help">Inactive employees are skipped when creating payroll. Existing salary records stay available.</p>
        </div>
        <div className="employee-rates-heading">
          <h4>Daily rate history</h4>
          <button type="button" className="button secondary compact-button" disabled={saving || hasChanges} onClick={onAddRate}><Plus size={15} /> Add new rate</button>
        </div>
        <div className="employee-rates-list">
          {employee.rates.length === 0 ? <p className="payment-history-empty">No daily rates recorded.</p> : <table>
            <thead><tr><th scope="col">Effective from</th><th scope="col">Daily rate</th><th scope="col">Status</th></tr></thead>
            <tbody>{employee.rates.map((rate) => <tr key={rate.id}>
              <td>{formatDate(rate.effective_from)}</td>
              <td><strong>{currency.format(rate.daily_rate)}</strong></td>
              <td>{rate.effective_from > today ? 'Scheduled' : rate.id === currentRateId ? 'Current' : 'Past'}</td>
            </tr>)}</tbody>
          </table>}
        </div>
        {error && <p className="employee-form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="button secondary" disabled={saving} onClick={onClose}>{hasChanges ? 'Cancel' : 'Close'}</button>
          <button type="submit" className="button primary" disabled={saving || !hasChanges || !trimmedName}>{saving ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </div>
  </div>
}
