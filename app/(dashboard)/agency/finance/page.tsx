import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { isAgencyApproved, requireAgencyOwner } from '@/lib/auth'
import { PendingAgencyGate } from '@/components/dashboard/PendingAgencyGate'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { normalizeCurrency } from '@/lib/currency'
import { getLocalDateString } from '@/lib/utils'
import { FinanceClientView } from './_components/FinanceClientView'
import type {
  AgencyBillingProfile,
  FinanceBrandOption,
  FinanceEmployeeOption,
  FinanceTransactionDTO,
  InvoiceDTO,
  InvoiceStatus,
  PayrollRecordDTO,
  PaymentMethod,
  TaxRecordDTO,
  TaxRecordStatus,
} from './types'

export const metadata: Metadata = {
  title: 'Finans Yönetimi – SMAUP',
  description:
    'Ajans nakit akışı, müşteri faturaları, tahsilatlar, çalışan maaş bordroları, vergiler ve kârlılık analizi.',
}

function getMetaStr(obj: Record<string, unknown>, key: string): string {
  const val = obj[key]
  return typeof val === 'string' ? val.trim() : ''
}

function toSafeObj(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  return {}
}

export default async function AgencyFinancePage() {
  const owner = await requireAgencyOwner()
  if (!isAgencyApproved(owner)) {
    return <PendingAgencyGate moduleName="Finans Yönetimi" />
  }
  const agencyId = owner.agencyId
  const todayStr = getLocalDateString()
  await ensureSuperAdminSchema()

  const [
    agency,
    brandsRaw,
    employeesRaw,
    invoicesRaw,
    payrollsRaw,
    taxesRaw,
    transactionsRaw,
  ] = await Promise.all([
    prisma.agencies.findUnique({
      where: { id: agencyId },
    }),
    prisma.brands.findMany({
      where: { agency_id: agencyId },
      include: {
        profiles: {
          where: { role: 'customer' },
          include: {
            users: { select: { raw_user_meta_data: true } },
          },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.profiles.findMany({
      where: { agency_id: agencyId, role: 'employee' },
      include: {
        users: { select: { email: true, raw_user_meta_data: true } },
      },
      orderBy: { first_name: 'asc' },
    }),
    prisma.invoices.findMany({
      where: { agency_id: agencyId },
      include: {
        brands: { select: { id: true, name: true } },
      },
      orderBy: [{ issue_date: 'desc' }, { created_at: 'desc' }],
    }),
    prisma.payroll_records.findMany({
      where: { agency_id: agencyId },
      include: {
        profiles: {
          include: {
            users: { select: { email: true, raw_user_meta_data: true } },
          },
        },
      },
      orderBy: [{ period_year: 'desc' }, { period_month: 'desc' }],
    }),
    prisma.tax_records.findMany({
      where: { agency_id: agencyId },
      orderBy: [{ due_date: 'asc' }, { created_at: 'desc' }],
    }),
    prisma.transactions.findMany({
      where: { agency_id: agencyId },
      include: {
        brands: { select: { id: true, name: true } },
        profiles: { select: { id: true, first_name: true, last_name: true } },
      },
      orderBy: [{ transaction_date: 'desc' }, { created_at: 'desc' }],
    }),
  ])

  const agencySocial = toSafeObj(agency?.social_media)
  const agencyProfile: AgencyBillingProfile = {
    name: agency?.name ?? 'Ajansım',
    contactEmail: agency?.contact_email ?? owner.email ?? '',
    contactPhone: agency?.contact_phone ?? '',
    address: agency?.address ?? '',
    taxOffice: getMetaStr(agencySocial, 'tax_office'),
    taxId: getMetaStr(agencySocial, 'tax_id'),
    currency: normalizeCurrency(agency?.currency),
  }

  const brands: FinanceBrandOption[] = brandsRaw.map((b) => {
    const cust = b.profiles[0]
    const meta = toSafeObj(cust?.users?.raw_user_meta_data)
    return {
      id: b.id,
      name: b.name,
      monthlyFee: Number(b.monthly_fee ?? 0),
      isActive: cust ? cust.is_active !== false : true,
      billingTitle: getMetaStr(meta, 'billing_title') || b.name,
      taxOffice: getMetaStr(meta, 'tax_office'),
      taxId: getMetaStr(meta, 'tax_id'),
    }
  })

  const employees: FinanceEmployeeOption[] = employeesRaw.map((e) => {
    const meta = toSafeObj(e.users?.raw_user_meta_data)
    const fullName =
      [e.first_name, e.last_name].filter(Boolean).join(' ') ||
      e.users?.email ||
      'Çalışan'
    return {
      id: e.id,
      fullName,
      department: getMetaStr(meta, 'department') || 'Operasyon',
      title: getMetaStr(meta, 'title') || 'Ekip Üyesi',
      salary: Number(e.salary ?? 0),
      iban: getMetaStr(meta, 'iban'),
      isActive: e.is_active !== false,
    }
  })

  const invoices: InvoiceDTO[] = invoicesRaw.map((inv) => {
    const issueStr = inv.issue_date.toISOString().slice(0, 10)
    const dueStr = inv.due_date.toISOString().slice(0, 10)
    let effectiveStatus: InvoiceStatus = inv.status
    if (inv.status === 'pending' && dueStr < todayStr) {
      effectiveStatus = 'overdue'
    }
    return {
      id: inv.id,
      brandId: inv.brand_id,
      brandName: inv.brands?.name ?? null,
      direction: inv.direction,
      invoiceNumber: inv.invoice_number,
      title: inv.title,
      counterpartyName: inv.counterparty_name,
      counterpartyTaxOffice: inv.counterparty_tax_office,
      counterpartyTaxId: inv.counterparty_tax_id,
      subtotal: Number(inv.subtotal),
      taxRate: inv.tax_rate,
      taxAmount: Number(inv.tax_amount),
      withholdingAmount: Number(inv.withholding_amount),
      totalAmount: Number(inv.total_amount),
      status: inv.status,
      effectiveStatus,
      issueDate: issueStr,
      dueDate: dueStr,
      paidAt: inv.paid_at?.toISOString() ?? null,
      paymentMethod: (inv.payment_method ?? 'bank_transfer') as PaymentMethod,
      billingPeriod: inv.billing_period,
      notes: inv.notes,
    }
  })

  const payrolls: PayrollRecordDTO[] = payrollsRaw.map((pr) => {
    const meta = toSafeObj(pr.profiles?.users?.raw_user_meta_data)
    const empName =
      [pr.profiles?.first_name, pr.profiles?.last_name].filter(Boolean).join(' ') ||
      pr.profiles?.users?.email ||
      'Çalışan'
    return {
      id: pr.id,
      employeeId: pr.employee_id,
      employeeName: empName,
      department: getMetaStr(meta, 'department') || 'Operasyon',
      title: getMetaStr(meta, 'title') || 'Ekip Üyesi',
      iban: getMetaStr(meta, 'iban'),
      periodYear: pr.period_year,
      periodMonth: pr.period_month,
      baseSalary: Number(pr.base_salary),
      bonusAmount: Number(pr.bonus_amount),
      deductionAmount: Number(pr.deduction_amount),
      employerTaxSgk: Number(pr.employer_tax_sgk),
      netPayable: Number(pr.net_payable),
      status: pr.status,
      paidAt: pr.paid_at?.toISOString() ?? null,
      paymentMethod: (pr.payment_method ?? 'bank_transfer') as PaymentMethod,
      note: pr.note,
    }
  })

  const taxRecords: TaxRecordDTO[] = taxesRaw.map((tx) => {
    const dueStr = tx.due_date.toISOString().slice(0, 10)
    let effectiveStatus: TaxRecordStatus = tx.status
    if (tx.status === 'pending' && dueStr < todayStr) {
      effectiveStatus = 'overdue'
    }
    return {
      id: tx.id,
      taxType: tx.tax_type,
      periodLabel: tx.period_label,
      dueDate: dueStr,
      amount: Number(tx.amount),
      status: tx.status,
      effectiveStatus,
      paidAt: tx.paid_at?.toISOString() ?? null,
      paymentMethod: (tx.payment_method ?? 'bank_transfer') as PaymentMethod,
      referenceNo: tx.reference_no,
      notes: tx.notes,
    }
  })

  const transactions: FinanceTransactionDTO[] = transactionsRaw.map((tr) => {
    const empName = tr.profiles
      ? [tr.profiles.first_name, tr.profiles.last_name].filter(Boolean).join(' ') || null
      : null
    return {
      id: tr.id,
      brandId: tr.brand_id,
      brandName: tr.brands?.name ?? null,
      employeeId: tr.employee_id,
      employeeName: empName,
      invoiceId: tr.invoice_id,
      payrollId: tr.payroll_id,
      taxRecordId: tr.tax_record_id,
      type: tr.type,
      category: tr.category,
      status: tr.status,
      amount: Number(tr.amount),
      taxRate: tr.tax_rate,
      taxAmount: Number(tr.tax_amount),
      paymentMethod: (tr.payment_method ?? 'bank_transfer') as PaymentMethod,
      isRecurring: tr.is_recurring,
      description: tr.description,
      transactionDate: tr.transaction_date.toISOString().slice(0, 10),
    }
  })

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <FinanceClientView
        agencyProfile={agencyProfile}
        brands={brands}
        employees={employees}
        invoices={invoices}
        payrolls={payrolls}
        taxRecords={taxRecords}
        transactions={transactions}
      />
    </div>
  )
}
