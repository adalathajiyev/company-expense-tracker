import { Search, UserPlus } from 'lucide-react'
import { useState } from 'react'
import type { Employee } from '../types'

interface Props {
  employees: Employee[]
  loading: boolean
  saving: boolean
  onAdd: () => void
  onManage: (employeeId: string) => void
}

export function EmployeesPanel({ employees, loading, saving, onAdd, onManage }: Props) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const query = search.trim().toLowerCase()
  const visibleEmployees = employees.filter((employee) =>
    (status === 'all' || employee.active === (status === 'active')) && employee.name.toLowerCase().includes(query),
  )

  return <section className="panel">
    <div className="panel-heading">
      <h3>Employees</h3>
      <button type="button" className="button primary compact-button" disabled={loading || saving} onClick={onAdd}>
        <UserPlus size={15} /> Add employee
      </button>
    </div>
    <div className="toolbar">
      <label className="search">
        <Search size={17} />
        <input aria-label="Search employees" placeholder="Search employees…" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <label className="period-select">
        <select aria-label="Filter by employee status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </label>
    </div>
    <div className="table-wrap employees-table">
      <table>
        <thead><tr><th scope="col">Employee</th><th scope="col">Status</th><th scope="col">Current daily rate</th><th scope="col">Actions</th></tr></thead>
        <tbody>
          {loading ? <tr><td colSpan={4} className="empty">Loading employees…</td></tr>
            : visibleEmployees.length === 0 ? <tr><td colSpan={4} className="empty">{employees.length ? 'No employees match these filters.' : 'No employees yet.'}</td></tr>
            : visibleEmployees.map((employee) => <tr key={employee.id}>
              <td><div className="merchant"><span className="merchant-icon violet" aria-hidden="true">{employee.name[0]}</span><strong>{employee.name}</strong></div></td>
              <td><span className={`status ${employee.active ? 'paid' : 'employee-inactive'}`}><i aria-hidden="true" />{employee.active ? 'Active' : 'Inactive'}</span></td>
              <td>{employee.current_rate === null ? 'No effective rate' : currency.format(employee.current_rate)}</td>
              <td><button type="button" className="button secondary compact-button" aria-label={`Manage ${employee.name}`} disabled={saving} onClick={() => onManage(employee.id)}>Manage</button></td>
            </tr>)}
        </tbody>
      </table>
    </div>
    {!loading && <div className="panel-footer">Showing {visibleEmployees.length} of {employees.length} employees</div>}
  </section>
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'AZN' })
