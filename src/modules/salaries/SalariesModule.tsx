import { BadgeDollarSign, Banknote, CalendarDays, CalendarPlus, Download, History, Pencil, Plus, Search, Trash2, UserPlus, Users, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AddEmployeeModal } from './components/AddEmployeeModal'
import { AddRateModal } from './components/AddRateModal'
import { AddSalaryModal } from './components/AddSalaryModal'
import { AddSalaryPaymentModal } from './components/AddSalaryPaymentModal'
import { CloseSalaryMonthModal } from './components/CloseSalaryMonthModal'
import { EditSalaryModal } from './components/EditSalaryModal'
import { EmployeesPanel } from './components/EmployeesPanel'
import { ManageEmployeeModal } from './components/ManageEmployeeModal'
import { RecordCashPaymentModal } from './components/RecordCashPaymentModal'
import { SalaryPaymentHistoryModal } from './components/SalaryPaymentHistoryModal'
import { addEmployeeRate, closePreviousSalaryMonthAndGenerate, createEmployee, createSalaryPayment, ensureMonthlySalary, getEmployees, getSalaries, getSalaryMonthClosePreview, removeMonthlySalary, removeSalaryPayment, updateEmployee, updateMonthlySalary } from './salaryService'
import type { Employee, EmployeeChanges, MonthlySalary, SalaryClosePreview, SalaryMonthCloseResult, SalaryPaymentInput, SalaryStatus, SalaryWorkInput } from './types'
import { formatDateTime, formatMonth, getBusinessDate, getBusinessMonth, isFutureBusinessDate } from '../../lib/businessDate'
import { sumMoney } from '../../lib/money'
import { sortByEnteredDateDesc } from '../../lib/dateSort'

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'AZN' })
const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
const statusLabels: Record<SalaryStatus, string> = { draft: 'Draft', in_progress: 'In progress', paid: 'Paid', overpaid: 'Payments exceed earned', closed: 'Closed' }
const salaryViews = [
  { id: 'monthly-salaries', label: 'Monthly salaries', icon: CalendarDays },
  { id: 'employees', label: 'Employees', icon: Users },
] as const
type SalaryView = typeof salaryViews[number]['id']
type EmployeeDialog = { kind: 'add' } | { kind: 'manage'; employeeId: string } | { kind: 'rate'; employeeId?: string }

export function SalariesModule() {
  const currentMonth = getBusinessMonth()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [salaries, setSalaries] = useState<MonthlySalary[]>([])
  const [loading, setLoading] = useState(true)
  const [employeesLoading, setEmployeesLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [view, setView] = useState<SalaryView>('monthly-salaries')
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState(`month:${currentMonth}`)
  const [employeeDialog, setEmployeeDialog] = useState<EmployeeDialog | null>(null)
  const [employeeError, setEmployeeError] = useState('')
  const [addSalaryOpen, setAddSalaryOpen] = useState(false)
  const [cashPaymentOpen, setCashPaymentOpen] = useState(false)
  const [closePreview, setClosePreview] = useState<SalaryClosePreview[] | null>(null)
  const [editSalary, setEditSalary] = useState<MonthlySalary | null>(null)
  const [paymentSalary, setPaymentSalary] = useState<MonthlySalary | null>(null)
  const [historySalary, setHistorySalary] = useState<MonthlySalary | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const activeEmployees = employees.filter((employee) => employee.active)
  const dialogEmployee = employeeDialog && 'employeeId' in employeeDialog
    ? employees.find((employee) => employee.id === employeeDialog.employeeId)
    : undefined

  async function reload() {
    const salaryRows = await getSalaries()
    const sortedSalaries = sortByEnteredDateDesc(salaryRows, (salary) => salary.salary_month, (salary) => salary.created_at)
    setSalaries(sortedSalaries)
    return sortedSalaries
  }

  useEffect(() => {
    reload().catch((error: Error) => setError(error.message)).finally(() => setLoading(false))
    getEmployees().then(setEmployees).catch((error: Error) => setError(error.message)).finally(() => setEmployeesLoading(false))
  }, [])

  const periods = useMemo(() => {
    const months = [...new Set(salaries.map((salary) => salary.salary_month.slice(0, 7)).concat(currentMonth))].sort().reverse()
    return { months, years: [...new Set(months.map((month) => month.slice(0, 4)))].sort().reverse() }
  }, [salaries, currentMonth])

  const employeeNames = useMemo(() => new Map(employees.map((employee) => [employee.id, employee.name])), [employees])
  const filtered = useMemo(() => {
    const prefix = period.split(':')[1]
    const query = search.toLowerCase()
    return salaries.filter((salary) => salary.salary_month.startsWith(prefix))
      .map((salary) => {
        const name = employeeNames.get(salary.employee_id) ?? salary.employee.name
        return name === salary.employee.name ? salary : { ...salary, employee: { ...salary.employee, name } }
      })
      .filter((salary) => `${salary.employee.name} ${salary.notes ?? ''}`.toLowerCase().includes(query))
  }, [salaries, search, period, employeeNames])
  const totals = {
    gross: sumMoney(filtered.map((salary) => salary.gross_salary)),
    paid: sumMoney(filtered.map((salary) => salary.total_paid)),
    meals: sumMoney(filtered.map((salary) => salary.meal_deduction)),
    receivable: sumMoney(filtered.map((salary) => salary.receivable_salary)),
  }

  async function runSaving(action: () => Promise<void>, fallback: string, showError = setError) {
    setSaving(true); showError(''); setNotice('')
    try { await action() }
    catch (error) { showError(error instanceof Error ? error.message : fallback) }
    finally { setSaving(false) }
  }

  async function reloadAfterSave(message: string) {
    try { await reload() }
    catch { setError(message) }
  }

  function showEmployeeDialog(dialog: EmployeeDialog | null) {
    setEmployeeError('')
    setEmployeeDialog(dialog)
  }

  async function refreshEmployeesAfterSave(saved: string) {
    try {
      setEmployees(await getEmployees())
      setNotice(saved)
      return true
    } catch {
      setError(`${saved} Reload the page to refresh the employee list.`)
      return false
    }
  }

  async function addEmployee(name: string, dailyRate: number, effectiveFrom: string) {
    await runSaving(async () => {
      await createEmployee(name, dailyRate, effectiveFrom)
      showEmployeeDialog(null)
      await refreshEmployeesAfterSave(`${name} was added.`)
    }, 'Could not add the employee.', setEmployeeError)
  }

  async function saveEmployee(changes: EmployeeChanges) {
    if (!dialogEmployee) return
    await runSaving(async () => {
      const updated = await updateEmployee(dialogEmployee.id, changes)
      setEmployees((current) => current.map((employee) => employee.id === updated.id ? { ...employee, ...updated } : employee)
        .sort((first, second) => first.name.localeCompare(second.name)))
      showEmployeeDialog(null)
      setNotice(`${updated.name} was updated.`)
    }, 'Could not update the employee.', setEmployeeError)
  }

  function closeRateDialog() {
    showEmployeeDialog(dialogEmployee ? { kind: 'manage', employeeId: dialogEmployee.id } : null)
  }

  async function addRate(employeeId: string, dailyRate: number, effectiveFrom: string) {
    await runSaving(async () => {
      await addEmployeeRate(employeeId, dailyRate, effectiveFrom)
      const refreshed = await refreshEmployeesAfterSave('The daily rate was saved.')
      if (refreshed) closeRateDialog()
      else showEmployeeDialog(null)
    }, 'Could not save the new rate.', setEmployeeError)
  }

  async function addSalary(employeeId: string, salaryMonth: string) {
    await runSaving(async () => { await ensureMonthlySalary(employeeId, salaryMonth); setAddSalaryOpen(false); setPeriod(`month:${salaryMonth}`); await reloadAfterSave('The salary was saved, but the list could not be refreshed. Reload the page to see it.') }, 'Could not add the monthly salary.')
  }

  function closeNotice(result: SalaryMonthCloseResult) {
    const closedLabel = monthFormatter.format(new Date(`${result.closed_month}T12:00:00`))
    const targetLabel = monthFormatter.format(new Date(`${result.target_month}T12:00:00`))
    if (result.already_closed && result.salaries_created === 0) return `${closedLabel} was already closed and ${targetLabel} already includes every active employee.`
    if (result.already_closed) return `Created ${result.salaries_created} salary ${result.salaries_created === 1 ? 'record' : 'records'} for ${targetLabel}. ${closedLabel} was already closed.`
    return `Closed ${closedLabel}, created ${result.expenses_created} cash ${result.expenses_created === 1 ? 'expense' : 'expenses'} totaling ${currency.format(Number(result.cash_expensed))}, and created ${result.salaries_created} ${targetLabel} salary ${result.salaries_created === 1 ? 'record' : 'records'}.`
  }

  async function finishCurrentMonthCreation() {
    const result = await closePreviousSalaryMonthAndGenerate(currentMonth)
    await reload()
    setClosePreview(null)
    setPeriod(`month:${currentMonth}`)
    setNotice(closeNotice(result))
  }

  async function prepareCurrentMonth() {
    setSaving(true); setError(''); setNotice('')
    try {
      const preview = await getSalaryMonthClosePreview(currentMonth)
      if (preview.length > 0) setClosePreview(preview)
      else await finishCurrentMonthCreation()
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not prepare the current month payroll.') }
    finally { setSaving(false) }
  }

  async function confirmCurrentMonth() {
    setSaving(true); setError('')
    try { await finishCurrentMonthCreation() }
    catch (error) { setError(error instanceof Error ? error.message : 'Could not close the previous month.') }
    finally { setSaving(false) }
  }

  async function recordCashPayment(input: { employeeId: string; salaryMonth: string; paymentDate: string; amount: number; note: string }) {
    await runSaving(async () => {
      const salaryId = await ensureMonthlySalary(input.employeeId, input.salaryMonth)
      await createSalaryPayment({ monthly_salary_id: salaryId, payment_date: input.paymentDate, payment_type: 'cash_payment', amount: input.amount, note: input.note })
      setCashPaymentOpen(false); setPeriod(`month:${input.salaryMonth}`)
      await reloadAfterSave('The cash payment was saved, but salaries could not be refreshed. Reload the page to see it.')
    }, 'Could not record the cash payment.')
  }

  async function saveSalary(input: SalaryWorkInput) {
    if (!editSalary) return
    await runSaving(async () => { await updateMonthlySalary(editSalary.id, input); setEditSalary(null); await reloadAfterSave('The salary was updated, but the list could not be refreshed. Reload the page to see it.') }, 'Could not update the salary.')
  }

  async function addPayment(input: SalaryPaymentInput) {
    if (isFutureBusinessDate(input.payment_date)) { setError('Payment date cannot be in the future.'); return }
    if (input.amount <= 0) { setError('Payment must be greater than zero.'); return }
    await runSaving(async () => { await createSalaryPayment(input); setPaymentSalary(null); await reloadAfterSave('The payment was saved, but salaries could not be refreshed. Reload the page to see it.') }, 'Could not record the salary payment.')
  }

  async function deletePayment(paymentId: string) {
    if (!window.confirm('Are you sure you want to delete this salary payment?')) return
    try {
      await removeSalaryPayment(paymentId)
      const updated = await reload()
      setHistorySalary((current) => current ? updated.find((salary) => salary.id === current.id) ?? null : null)
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not delete the salary payment.') }
  }

  async function deleteSalary(id: string) {
    if (!window.confirm('Are you sure you want to delete this monthly salary and all its payments?')) return
    try { await removeMonthlySalary(id); setSalaries((current) => current.filter((salary) => salary.id !== id)) }
    catch (error) { setError(error instanceof Error ? error.message : 'Could not delete the monthly salary.') }
  }

  function openCashPayment() {
    if (activeEmployees.length === 0) { setError('Add or reactivate an employee to record a cash payment, or open an existing salary to record a payment there.'); return }
    setCashPaymentOpen(true)
  }

  function exportCsv() {
    const rows = [['Month', 'Employee', 'Daily rate', 'Days worked', 'Gross salary', 'Card transferred', 'Cash payments', 'Cash credit carried in', 'Card credit carried in', 'Meals', 'Meal deduction', 'Receivable salary', 'Closed at'], ...filtered.map((salary) => [formatMonth(salary.salary_month), salary.employee.name, String(salary.daily_rate_snapshot), String(salary.days_worked), String(salary.gross_salary), String(salary.card_transferred), String(salary.cash_paid), String(salary.cash_credit), String(salary.card_credit), String(salary.meal_count), String(salary.meal_deduction), String(salary.receivable_salary), salary.closed_at ? formatDateTime(salary.closed_at) : ''])]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n')
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); link.download = `salaries-${getBusinessDate()}.csv`; link.click(); URL.revokeObjectURL(link.href)
  }

  return <>
    <header><div><p className="eyebrow">MONTHLY PAYROLL</p><h1>Salaries</h1><p>Track employee rates, work days, meals, and cash or card salary payments.</p></div>{view === 'monthly-salaries' && <div className="header-actions"><button className="button secondary" onClick={exportCsv}><Download size={16} /> Export</button><button className="button secondary" disabled={saving || employeesLoading} onClick={openCashPayment}><Banknote size={16} /> Record cash payment</button><button className="button primary" disabled={saving || employeesLoading} onClick={prepareCurrentMonth}><CalendarPlus size={17} /> Create current month</button></div>}</header>
    {error && <div className="error-banner">{error}<button onClick={() => setError('')}><X size={15} /></button></div>}
    {notice && <div className="error-banner success-banner">{notice}<button onClick={() => setNotice('')}><X size={15} /></button></div>}
    <div className="segmented salary-views" role="tablist" aria-label="Salaries views">
      {salaryViews.map(({ id, label, icon: Icon }, index) => <button
        key={id} type="button" role="tab" id={`salary-tab-${id}`} aria-controls={`salary-panel-${id}`}
        aria-selected={view === id} tabIndex={view === id ? 0 : -1} className={view === id ? 'selected' : ''}
        onClick={() => setView(id)}
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
          event.preventDefault()
          const target = salaryViews[event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index].id
          setView(target)
          document.getElementById(`salary-tab-${target}`)?.focus()
        }}
      ><Icon size={15} />{label}</button>)}
    </div>
    <section className="panel" role="tabpanel" id="salary-panel-monthly-salaries" aria-labelledby="salary-tab-monthly-salaries" hidden={view !== 'monthly-salaries'}>
      <div className="panel-heading"><div><h3>Monthly salaries</h3><p>Daily rates are snapshotted separately for every month</p></div><label className="period-select"><CalendarDays size={15} /><select value={period} onChange={(event) => setPeriod(event.target.value)}><optgroup label="Whole year">{periods.years.map((year) => <option key={year} value={`year:${year}`}>{year} — whole year</option>)}</optgroup><optgroup label="By month">{periods.months.map((month) => <option key={month} value={`month:${month}`}>{monthFormatter.format(new Date(`${month}-01T12:00:00`))}</option>)}</optgroup></select></label></div>
      <div className="toolbar"><label className="search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search employees..." /></label><button className="button secondary compact-button" disabled={saving || employeesLoading} onClick={() => showEmployeeDialog({ kind: 'add' })}><UserPlus size={15} /> Add employee</button><button className="button secondary compact-button" disabled={saving || activeEmployees.length === 0} onClick={() => showEmployeeDialog({ kind: 'rate' })}><BadgeDollarSign size={15} /> Change rate</button><button className="button secondary compact-button" disabled={saving || activeEmployees.length === 0} onClick={() => setAddSalaryOpen(true)}><Plus size={15} /> Add one salary</button><span className="results">{filtered.length} entries</span></div>
      <div className="table-wrap salary-table"><table><thead><tr><th>Employee</th><th>Rate / days</th><th className="amount">Gross</th><th className="amount">Card</th><th className="amount">Cash payments</th><th>Meals</th><th className="amount">Receivable</th><th>Status</th><th>Actions</th><th /></tr></thead><tbody>{loading ? <tr><td colSpan={10} className="empty">Loading salaries…</td></tr> : filtered.length === 0 ? <tr><td colSpan={10} className="empty">No salaries for this period.</td></tr> : filtered.map((salary) => <tr key={salary.id}>
        <td><div className="merchant"><span className="merchant-icon violet">{salary.employee.name[0]}</span><div><strong>{salary.employee.name}</strong><span>{salary.notes || monthFormatter.format(new Date(`${salary.salary_month}T12:00:00`))}</span></div></div></td>
        <td><strong>{currency.format(Number(salary.daily_rate_snapshot))}</strong><div className="paid-detail">{salary.days_worked} days</div></td>
        <td className="amount"><strong>{currency.format(salary.gross_salary)}</strong></td><td className="amount">{currency.format(salary.card_transferred)}{salary.card_credit > 0 && <div className="paid-detail">{currency.format(salary.card_credit)} carried in</div>}</td><td className="amount">{currency.format(salary.cash_paid)}{salary.cash_credit > 0 && <div className="paid-detail">{currency.format(salary.cash_credit)} carried in</div>}</td>
        <td>{salary.meal_count}<div className="paid-detail">−{currency.format(salary.meal_deduction)}</div></td><td className="amount"><strong className={salary.receivable_salary < 0 ? 'negative-amount' : ''}>{currency.format(salary.receivable_salary)}</strong></td>
        <td><span className={`status ${salary.status === 'paid' || salary.status === 'closed' ? 'paid' : 'pending'}`}><i />{statusLabels[salary.status]}</span></td>
        <td><div className="row-actions"><button className="icon-button" disabled={Boolean(salary.closed_at)} title={salary.closed_at ? 'Closed salaries cannot be edited' : 'Edit days and meals'} onClick={() => setEditSalary(salary)}><Pencil size={15} /></button><button className="icon-button payment" disabled={Boolean(salary.closed_at)} title={salary.closed_at ? 'Closed salaries cannot receive payments' : 'Record salary payment'} onClick={() => setPaymentSalary(salary)}><Banknote size={15} /></button><button className="icon-button" title="Payment history" onClick={() => setHistorySalary(salary)}><History size={15} /></button></div></td><td><button className="icon-button delete" disabled={Boolean(salary.closed_at)} title={salary.closed_at ? 'Closed salaries cannot be deleted' : 'Delete salary'} onClick={() => deleteSalary(salary.id)}><Trash2 size={15} /></button></td>
      </tr>)}</tbody>{!loading && <tfoot><tr><td colSpan={2} className="total-label">Totals</td><td className="amount total-amount">{currency.format(totals.gross)}</td><td colSpan={2} className="amount total-amount">{currency.format(totals.paid)}</td><td className="amount total-amount">−{currency.format(totals.meals)}</td><td className="amount total-amount">{currency.format(totals.receivable)}</td><td colSpan={3} /></tr></tfoot>}</table></div>
      <div className="panel-footer">Showing {filtered.length} of {salaries.length} salary records <span>{employees.length} employees</span></div>
    </section>
    <div role="tabpanel" id="salary-panel-employees" aria-labelledby="salary-tab-employees" hidden={view !== 'employees'}>
      <EmployeesPanel employees={employees} loading={employeesLoading} saving={saving} onAdd={() => showEmployeeDialog({ kind: 'add' })} onManage={(employeeId) => showEmployeeDialog({ kind: 'manage', employeeId })} />
    </div>
    {employeeDialog?.kind === 'add' && <AddEmployeeModal saving={saving} error={employeeError} onClose={() => showEmployeeDialog(null)} onSubmit={addEmployee} />}
    {employeeDialog?.kind === 'manage' && dialogEmployee && <ManageEmployeeModal key={dialogEmployee.id} employee={dialogEmployee} saving={saving} error={employeeError} onClose={() => showEmployeeDialog(null)} onAddRate={() => showEmployeeDialog({ kind: 'rate', employeeId: dialogEmployee.id })} onSubmit={saveEmployee} />}
    {employeeDialog?.kind === 'rate' && <AddRateModal employees={activeEmployees} employee={dialogEmployee} saving={saving} error={employeeError} onClose={closeRateDialog} onSubmit={addRate} />}
    {addSalaryOpen && <AddSalaryModal employees={activeEmployees} defaultMonth={currentMonth} saving={saving} onClose={() => setAddSalaryOpen(false)} onSubmit={addSalary} />}
    {cashPaymentOpen && <RecordCashPaymentModal employees={activeEmployees} defaultMonth={currentMonth} saving={saving} onClose={() => setCashPaymentOpen(false)} onSubmit={recordCashPayment} />}
    {closePreview && <CloseSalaryMonthModal preview={closePreview} targetMonth={currentMonth} saving={saving} onClose={() => setClosePreview(null)} onConfirm={confirmCurrentMonth} />}
    {editSalary && <EditSalaryModal salary={editSalary} saving={saving} onClose={() => setEditSalary(null)} onSubmit={saveSalary} />}
    {paymentSalary && <AddSalaryPaymentModal salary={paymentSalary} saving={saving} onClose={() => setPaymentSalary(null)} onSubmit={addPayment} />}
    {historySalary && <SalaryPaymentHistoryModal salary={historySalary} onClose={() => setHistorySalary(null)} onDelete={deletePayment} />}
  </>
}
