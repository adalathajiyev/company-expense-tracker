alter table public.monthly_salaries
  drop constraint monthly_salaries_days_worked_check,
  add constraint monthly_salaries_days_worked_check
    check (days_worked >= 0 and days_worked <= 40);
