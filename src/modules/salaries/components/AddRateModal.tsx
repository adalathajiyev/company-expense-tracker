import { FormEvent, useState } from 'react'
import { BadgeDollarSign, X } from 'lucide-react'
import type { Employee } from '../types'
import { getBusinessMonth } from '../../../lib/businessDate'
import { DateInput } from '../../../components/DateInput'

interface Props {
  employees: Employee[]
  employee?: Employee
  saving: boolean
  error: string
  onClose: () => void
  onSubmit: (employeeId: string, dailyRate: number, effectiveFrom: string) => Promise<void>
}

export function AddRateModal({ employees, employee, saving, error, onClose, onSubmit }: Props) {
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(employees[0]?.id ?? '')
  const employeeId = employee?.id ?? selectedEmployeeId
  const [dailyRate, setDailyRate] = useState(0)
  const [effectiveFrom, setEffectiveFrom] = useState(() => {
    const monthStart = new Date(`${getBusinessMonth()}-01T00:00:00Z`)
    if (employee) monthStart.setUTCMonth(monthStart.getUTCMonth() + 1)
    return monthStart.toISOString().slice(0, 10)
  })

  async function submit(event: FormEvent) { event.preventDefault(); await onSubmit(employeeId, dailyRate, effectiveFrom) }

  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="add-employee-rate-title" onKeyDown={(event) => event.key === 'Escape' && !saving && onClose()}>
    <div className="modal-head"><div><span className="modal-icon"><BadgeDollarSign size={20} /></span><div><h3 id="add-employee-rate-title">{employee ? `Add daily rate for ${employee.name}` : 'Change daily rate'}</h3><p>New monthly salaries use the rate in effect on the first day of the month.</p></div></div><button className="icon-button" aria-label="Close daily rate form" disabled={saving} onClick={onClose}><X size={19} /></button></div>
    <form onSubmit={submit}><div className="form-grid">
      {!employee && <label className="wide">Employee<span>*</span><select autoFocus required value={employeeId} onChange={(event) => setSelectedEmployeeId(event.target.value)}><option value="" disabled>Select an employee</option>{employees.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>}
      <label>New daily rate<span>*</span><div className="money-input"><span>₼</span><input autoFocus={Boolean(employee)} type="number" min="0.01" step="0.01" required value={dailyRate || ''} onChange={(event) => setDailyRate(event.target.value === '' ? 0 : Number(event.target.value))} /></div></label>
      <label>Effective from<span>*</span><DateInput required value={effectiveFrom} onChange={setEffectiveFrom} /></label>
    </div>{error && <p className="employee-form-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={onClose}>Cancel</button><button className="button primary" disabled={saving || !employeeId}>{saving ? 'Saving…' : 'Save new rate'}</button></div></form>
  </div></div>
}
