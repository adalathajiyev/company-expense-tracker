import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addEmployeeRate, ensureMonthlySalary, updateEmployee } from '../src/modules/salaries/salaryService'

const { from } = vi.hoisted(() => ({ from: vi.fn() }))
vi.mock('../src/lib/supabase', () => ({ supabase: { from } }))

function employeeQuery(data: object | null) {
  return {
    update: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
  }
}

beforeEach(() => from.mockReset())

describe('employee management', () => {
  it('updates only the requested fields on the selected employee', async () => {
    const employee = { id: 'employee-1', name: 'Aysel', active: false }
    const query = employeeQuery(employee)
    from.mockReturnValue(query)

    await expect(updateEmployee(employee.id, { active: false })).resolves.toEqual(employee)

    expect(from).toHaveBeenCalledWith('employees')
    expect(query.update).toHaveBeenCalledWith({ active: false })
    expect(query.eq).toHaveBeenCalledWith('id', employee.id)
  })

  it('reports when an employee update returns no row', async () => {
    from.mockReturnValue(employeeQuery(null))

    await expect(updateEmployee('employee-1', { name: 'Aysel' })).rejects.toThrow('permission to edit')
  })

  it('reports a conflicting rate effective date', async () => {
    const insert = vi.fn().mockResolvedValue({ error: { code: '23505' } })
    from.mockReturnValue({ insert })

    await expect(addEmployeeRate('employee-1', 30, '2026-12-01')).rejects.toThrow('already has a rate for that effective date')
  })
})

describe('monthly salaries for inactive employees', () => {
  it('returns an existing salary for payment without checking employee status', async () => {
    from.mockReturnValue(employeeQuery({ id: 'salary-1' }))

    await expect(ensureMonthlySalary('employee-1', '2026-11')).resolves.toBe('salary-1')

    expect(from.mock.calls).toEqual([['monthly_salaries']])
  })

  it('stops before looking up a rate or inserting a new salary', async () => {
    from.mockReturnValueOnce(employeeQuery(null)).mockReturnValueOnce(employeeQuery({ active: false }))

    await expect(ensureMonthlySalary('employee-1', '2026-11')).rejects.toThrow('Reactivate this employee')

    expect(from.mock.calls).toEqual([['monthly_salaries'], ['employees']])
  })
})
