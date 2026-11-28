import { FormEvent, useState } from 'react'
import { UserPlus, X } from 'lucide-react'
import { getBusinessDate } from '../../../lib/businessDate'
import { DateInput } from '../../../components/DateInput'

interface Props { saving: boolean; error: string; onClose: () => void; onSubmit: (name: string, dailyRate: number, effectiveFrom: string) => Promise<void> }

export function AddEmployeeModal({ saving, error, onClose, onSubmit }: Props) {
  const today = getBusinessDate()
  const [name, setName] = useState('')
  const [dailyRate, setDailyRate] = useState(0)
  const [effectiveFrom, setEffectiveFrom] = useState(`${today.slice(0, 7)}-01`)

  async function submit(event: FormEvent) { event.preventDefault(); await onSubmit(name.trim(), dailyRate, effectiveFrom) }

  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="add-employee-title" onKeyDown={(event) => event.key === 'Escape' && !saving && onClose()}>
    <div className="modal-head"><div><span className="modal-icon"><UserPlus size={20} /></span><div><h3 id="add-employee-title">Add employee</h3><p>Create an employee and their initial daily rate</p></div></div><button className="icon-button" aria-label="Close add employee" disabled={saving} onClick={onClose}><X size={19} /></button></div>
    <form onSubmit={submit}><div className="form-grid">
      <label className="wide">Employee name<span>*</span><input autoFocus required value={name} onChange={(event) => setName(event.target.value)} placeholder="Employee's full name" /></label>
      <label>Daily rate<span>*</span><div className="money-input"><span>₼</span><input type="number" min="0.01" step="0.01" required value={dailyRate || ''} onChange={(event) => setDailyRate(event.target.value === '' ? 0 : Number(event.target.value))} /></div></label>
      <label>Effective from<span>*</span><DateInput required value={effectiveFrom} onChange={setEffectiveFrom} /></label>
    </div>{error && <p className="employee-form-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={onClose}>Cancel</button><button className="button primary" disabled={saving || !name.trim()}>{saving ? 'Saving…' : 'Add employee'}</button></div></form>
  </div></div>
}
