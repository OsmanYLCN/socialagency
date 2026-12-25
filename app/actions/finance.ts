'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getApprovedAgencyOwner as getAgencyOwner } from '@/lib/auth'
import { getFormString, parseNonNegativeNumber, validateDate } from '@/lib/validation'
import {
  finance_payment_method,
  invoice_direction,
  invoice_status,
  payroll_status,
  tax_record_status,
  tax_record_type,
  transaction_category,
  transaction_status,
  transaction_type,
} from '@prisma/client'

function roundCurrency(val: number): number {
  return Math.round(val * 100) / 100
}

function getFinanceErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code
    if (code === 'P2002') {
      return 'Bu kayıt zaten mevcut (mükerrer fatura numarası veya dönem kaydı engellendi).'
    }
    if (code === 'P2034') {
      return 'Eşzamanlı işlem çakışması oluştu. Lütfen tekrar deneyin.'
    }
  }
  return err instanceof Error ? err.message : fallback
}

function revalidateFinancePaths() {
  revalidatePath('/agency/finance')
  revalidatePath('/agency/organization')
  revalidatePath('/agency')
}

function parsePaymentMethod(raw: string): finance_payment_method {
  const allowed = Object.values(finance_payment_method) as string[]
  return allowed.includes(raw) ? (raw as finance_payment_method) : 'bank_transfer'
}

// ============================================================================
// 1. FATURA AKSİYONLARI (INVOICES)
// ============================================================================

export async function createInvoiceAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }
  const agencyId = owner.agencyId

  const directionStr = getFormString(formData, 'direction') || 'outgoing'
  const invoiceNumber = getFormString(formData, 'invoice_number')
  const title = getFormString(formData, 'title')
  const brandIdRaw = getFormString(formData, 'brand_id')
  const counterpartyName = getFormString(formData, 'counterparty_name')
  const counterpartyTaxOffice = getFormString(formData, 'counterparty_tax_office')
  const counterpartyTaxId = getFormString(formData, 'counterparty_tax_id')
  const subtotalStr = getFormString(formData, 'subtotal')
  const taxRateStr = getFormString(formData, 'tax_rate') || '20'
  const withholdingStr = getFormString(formData, 'withholding_amount') || '0'
  const statusStr = getFormString(formData, 'status') || 'pending'
  const issueDateStr = getFormString(formData, 'issue_date')
  const dueDateStr = getFormString(formData, 'due_date')
  const paymentMethod = parsePaymentMethod(getFormString(formData, 'payment_method'))
  const notes = getFormString(formData, 'notes')
  const expenseCategoryStr = getFormString(formData, 'expense_category') || 'other'

  if (!['outgoing', 'incoming'].includes(directionStr)) {
    return { error: 'Geçerli bir fatura yönü seçilmelidir.' }
  }
  if (!invoiceNumber || invoiceNumber.length > 64) {
    return { error: 'Fatura numarası zorunludur (en fazla 64 karakter).' }
  }
  if (!title || title.length > 255) {
    return { error: 'Fatura başlığı / açıklaması zorunludur.' }
  }
  if (!counterpartyName || counterpartyName.length > 255) {
    return { error: 'Muhatap / Firma unvanı zorunludur.' }
  }

  const subtotalRaw = parseNonNegativeNumber(subtotalStr, 'KDV hariç tutar')
  if (typeof subtotalRaw === 'string') return { error: subtotalRaw }
  const subtotal = roundCurrency(subtotalRaw)
  if (subtotal <= 0) return { error: 'Fatura tutarı 0\'dan büyük olmalıdır.' }

  const taxRate = Number(taxRateStr)
  if (![0, 1, 10, 20].includes(taxRate)) {
    return { error: 'Geçerli bir KDV oranı (%0, %1, %10, %20) seçilmelidir.' }
  }

  const withholdingRaw = parseNonNegativeNumber(withholdingStr, 'Stopaj / Tevkifat')
  if (typeof withholdingRaw === 'string') return { error: withholdingRaw }
  const withholding = roundCurrency(withholdingRaw)

  const issueErr = validateDate(issueDateStr)
  if (issueErr) return { error: `Fatura tarihi: ${issueErr}` }
  const dueErr = validateDate(dueDateStr)
  if (dueErr) return { error: `Vade tarihi: ${dueErr}` }

  const allowedStatuses = Object.values(invoice_status) as string[]
  const status: invoice_status = allowedStatuses.includes(statusStr)
    ? (statusStr as invoice_status)
    : 'pending'

  let validBrandId: string | null = null
  if (brandIdRaw) {
    const brand = await prisma.brands.findFirst({
      where: { id: brandIdRaw, agency_id: agencyId },
      select: { id: true },
    })
    if (!brand) return { error: 'Seçilen marka ajansınıza ait değil.' }
    validBrandId = brand.id
  }

  const taxAmount = roundCurrency(subtotal * (taxRate / 100))
  const grossTotal = roundCurrency(subtotal + taxAmount)
  if (withholding > grossTotal) {
    return { error: 'Stopaj / tevkifat tutarı KDV dahil fatura toplamını aşamaz.' }
  }
  const totalAmount = roundCurrency(grossTotal - withholding)
  const direction = directionStr as invoice_direction

  const allowedCategories = Object.values(transaction_category) as string[]
  const incomingCategory: transaction_category = allowedCategories.includes(expenseCategoryStr)
    ? (expenseCategoryStr as transaction_category)
    : 'other'

  try {
    await prisma.$transaction(
      async (tx) => {
        const duplicate = await tx.invoices.findFirst({
          where: { agency_id: agencyId, invoice_number: invoiceNumber },
          select: { id: true },
        })
        if (duplicate) {
          throw new Error(`#${invoiceNumber} numaralı fatura zaten mevcut.`)
        }

        const inv = await tx.invoices.create({
          data: {
            agency_id: agencyId,
            brand_id: validBrandId,
            direction,
            invoice_number: invoiceNumber,
            title,
            counterparty_name: counterpartyName,
            counterparty_tax_office: counterpartyTaxOffice || null,
            counterparty_tax_id: counterpartyTaxId || null,
            subtotal,
            tax_rate: taxRate,
            tax_amount: taxAmount,
            withholding_amount: withholding,
            total_amount: totalAmount,
            status,
            issue_date: new Date(`${issueDateStr}T00:00:00.000Z`),
            due_date: new Date(`${dueDateStr}T00:00:00.000Z`),
            paid_at: status === 'paid' ? new Date() : null,
            payment_method: paymentMethod,
            billing_period: issueDateStr.slice(0, 7),
            notes: notes ? notes.slice(0, 2000) : null,
          },
        })

        if (status === 'paid') {
          await tx.transactions.create({
            data: {
              agency_id: agencyId,
              brand_id: validBrandId,
              invoice_id: inv.id,
              type: direction === 'outgoing' ? 'income' : 'expense',
              category: direction === 'outgoing' ? 'client_payment' : incomingCategory,
              status: 'completed',
              amount: totalAmount,
              tax_rate: taxRate,
              tax_amount: taxAmount,
              payment_method: paymentMethod,
              transaction_date: new Date(`${issueDateStr}T00:00:00.000Z`),
              description: `Fatura #${invoiceNumber} – ${title} (${counterpartyName})`,
            },
          })
        }
      },
      { isolationLevel: 'Serializable' }
    )

    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    return { error: getFinanceErrorMessage(err, 'Fatura kaydedilirken hata oluştu.') }
  }
}

export async function toggleInvoicePaidAction(
  invoiceId: string,
  markPaid: boolean,
  paymentMethodStr?: string
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) {
    return { error: 'Yetkisiz erişim.' }
  }
  const agencyId = owner.agencyId
  const todayIso = new Date().toISOString().slice(0, 10)

  try {
    await prisma.$transaction(
      async (tx) => {
        const invoice = await tx.invoices.findFirst({
          where: { id: invoiceId, agency_id: agencyId },
        })
        if (!invoice) {
          throw new Error('Fatura bulunamadı.')
        }
        if (invoice.status === 'cancelled' || invoice.status === 'draft') {
          throw new Error('İptal edilmiş veya taslak faturaların ödeme durumu değiştirilemez.')
        }
        if (markPaid && invoice.status === 'paid') {
          return
        }
        if (!markPaid && invoice.status !== 'paid') {
          return
        }

        const paymentMethod = paymentMethodStr
          ? parsePaymentMethod(paymentMethodStr)
          : invoice.payment_method ?? 'bank_transfer'

        const dueIso = invoice.due_date.toISOString().slice(0, 10)
        const revertedStatus: invoice_status = dueIso < todayIso ? 'overdue' : 'pending'

        const updated = await tx.invoices.updateMany({
          where: { id: invoice.id, agency_id: agencyId, status: invoice.status },
          data: {
            status: markPaid ? 'paid' : revertedStatus,
            paid_at: markPaid ? new Date() : null,
            payment_method: paymentMethod,
            updated_at: new Date(),
          },
        })
        if (updated.count !== 1) {
          throw new Error('Fatura durumu başka bir işlem tarafından güncellendi.')
        }

        const prevTx = await tx.transactions.findFirst({
          where: { invoice_id: invoice.id, agency_id: agencyId },
          select: { category: true },
        })

        await tx.transactions.deleteMany({
          where: { invoice_id: invoice.id, agency_id: agencyId },
        })

        if (markPaid) {
          await tx.transactions.create({
            data: {
              agency_id: agencyId,
              brand_id: invoice.brand_id,
              invoice_id: invoice.id,
              type: invoice.direction === 'outgoing' ? 'income' : 'expense',
              category:
                invoice.direction === 'outgoing'
                  ? 'client_payment'
                  : (prevTx?.category ?? 'other'),
              status: 'completed',
              amount: invoice.total_amount,
              tax_rate: invoice.tax_rate,
              tax_amount: invoice.tax_amount,
              payment_method: paymentMethod,
              transaction_date: new Date(`${todayIso}T00:00:00.000Z`),
              description: `Fatura #${invoice.invoice_number} – ${invoice.title} (${invoice.counterparty_name})`,
            },
          })
        }
      },
      { isolationLevel: 'Serializable' }
    )

    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    return { error: getFinanceErrorMessage(err, 'Fatura durumu güncellenemedi.') }
  }
}

export async function deleteInvoiceAction(
  invoiceId: string
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }

  const existing = await prisma.invoices.findFirst({
    where: { id: invoiceId, agency_id: owner.agencyId },
    select: { id: true },
  })
  if (!existing) return { error: 'Fatura bulunamadı.' }

  try {
    await prisma.invoices.delete({ where: { id: invoiceId } })
    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Fatura silinirken hata oluştu.'
    return { error: msg }
  }
}

// Seçili dönem (yıl/ay) için aktif müşterilerin aylık sözleşme bedellerinden otomatik fatura üretir
export async function generateMonthlyClientInvoicesAction(
  year: number,
  month: number,
  taxRate = 20
): Promise<{ success?: boolean; createdCount?: number; skippedCount?: number; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }
  const agencyId = owner.agencyId

  if (!Number.isInteger(year) || year < 2020 || year > 2100 || month < 1 || month > 12) {
    return { error: 'Geçersiz dönem seçimi.' }
  }

  const periodStr = `${year}-${String(month).padStart(2, '0')}`
  const validTaxRate = [0, 1, 10, 20].includes(taxRate) ? taxRate : 20

  const brands = await prisma.brands.findMany({
    where: { agency_id: agencyId },
    include: {
      profiles: {
        where: { role: 'customer' },
        include: {
          users: { select: { raw_user_meta_data: true } },
        },
      },
    },
  })

  const eligibleBrands = brands.filter((b) => {
    const fee = Number(b.monthly_fee ?? 0)
    if (fee <= 0) return false
    const custProfile = b.profiles[0]
    if (custProfile && custProfile.is_active === false) return false
    return true
  })

  if (eligibleBrands.length === 0) {
    return { error: 'Aylık sözleşme bedeli (monthly_fee > 0) tanımlı aktif müşteri bulunamadı.' }
  }

  const issueDateStr = `${periodStr}-01`
  const dueDay = 15
  const dueDateStr = `${periodStr}-${String(dueDay).padStart(2, '0')}`

  const MONTH_LABELS = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
  ]
  const monthName = MONTH_LABELS[month - 1] ?? ''
  const invPrefix = `FTR-${year}${String(month).padStart(2, '0')}-`

  let createdCount = 0
  let skippedCount = 0

  try {
    await prisma.$transaction(
      async (tx) => {
        const [existingPeriodInvoices, existingPrefixed] = await Promise.all([
          tx.invoices.findMany({
            where: {
              agency_id: agencyId,
              direction: 'outgoing',
              billing_period: periodStr,
              status: { not: 'cancelled' },
            },
            select: { brand_id: true },
          }),
          tx.invoices.findMany({
            where: {
              agency_id: agencyId,
              invoice_number: { startsWith: invPrefix },
            },
            select: { invoice_number: true },
          }),
        ])

        const alreadyBilledBrandIds = new Set(
          existingPeriodInvoices.map((i) => i.brand_id).filter((id): id is string => Boolean(id))
        )

        let maxSeq = 0
        for (const item of existingPrefixed) {
          const suffix = item.invoice_number.slice(invPrefix.length)
          const parsedSeq = parseInt(suffix, 10)
          if (Number.isFinite(parsedSeq) && parsedSeq > maxSeq) {
            maxSeq = parsedSeq
          }
        }
        let seq = maxSeq + 1

        for (const brand of eligibleBrands) {
          if (alreadyBilledBrandIds.has(brand.id)) {
            skippedCount++
            continue
          }

          const custUserMeta = brand.profiles[0]?.users?.raw_user_meta_data
          const meta =
            custUserMeta && typeof custUserMeta === 'object' && !Array.isArray(custUserMeta)
              ? (custUserMeta as Record<string, unknown>)
              : {}

          const billingTitle =
            typeof meta.billing_title === 'string' && meta.billing_title.trim()
              ? meta.billing_title.trim()
              : brand.name
          const taxOffice =
            typeof meta.tax_office === 'string' && meta.tax_office.trim()
              ? meta.tax_office.trim()
              : null
          const taxId =
            typeof meta.tax_id === 'string' && meta.tax_id.trim()
              ? meta.tax_id.trim()
              : null

          const subtotal = roundCurrency(Number(brand.monthly_fee ?? 0))
          const taxAmount = roundCurrency(subtotal * (validTaxRate / 100))
          const totalAmount = roundCurrency(subtotal + taxAmount)
          const invNo = `${invPrefix}${String(seq).padStart(3, '0')}`
          seq++

          await tx.invoices.create({
            data: {
              agency_id: agencyId,
              brand_id: brand.id,
              direction: 'outgoing',
              invoice_number: invNo,
              title: `${monthName} ${year} Sosyal Medya & Dijital Ajans Hizmet Bedeli`,
              counterparty_name: billingTitle,
              counterparty_tax_office: taxOffice,
              counterparty_tax_id: taxId,
              subtotal,
              tax_rate: validTaxRate,
              tax_amount: taxAmount,
              withholding_amount: 0,
              total_amount: totalAmount,
              status: 'pending',
              issue_date: new Date(`${issueDateStr}T00:00:00.000Z`),
              due_date: new Date(`${dueDateStr}T00:00:00.000Z`),
              payment_method: 'bank_transfer',
              billing_period: periodStr,
              notes: `${brand.name} aylık sözleşme bedeli üzerinden otomatik oluşturuldu.`,
            },
          })
          createdCount++
        }
      },
      { isolationLevel: 'Serializable' }
    )

    revalidateFinancePaths()
    return { success: true, createdCount, skippedCount }
  } catch (err: unknown) {
    return { error: getFinanceErrorMessage(err, 'Toplu fatura üretimi başarısız oldu.') }
  }
}

// ============================================================================
// 2. PERSONEL MAAŞ & BORDRO AKSİYONLARI (PAYROLL)
// ============================================================================

export async function generateMonthlyPayrollAction(
  year: number,
  month: number
): Promise<{ success?: boolean; createdCount?: number; skippedCount?: number; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }
  const agencyId = owner.agencyId

  if (!Number.isInteger(year) || year < 2020 || year > 2100 || month < 1 || month > 12) {
    return { error: 'Geçersiz bordro dönemi.' }
  }

  const employees = await prisma.profiles.findMany({
    where: {
      agency_id: agencyId,
      role: 'employee',
      is_active: { not: false },
    },
    select: {
      id: true,
      salary: true,
    },
  })

  if (employees.length === 0) {
    return { error: 'Bordro oluşturulacak aktif çalışan bulunamadı.' }
  }

  let createdCount = 0
  let skippedCount = 0

  try {
    await prisma.$transaction(
      async (tx) => {
        const existingPayrolls = await tx.payroll_records.findMany({
          where: {
            agency_id: agencyId,
            period_year: year,
            period_month: month,
          },
          select: { employee_id: true },
        })
        const existingEmpIds = new Set(existingPayrolls.map((p) => p.employee_id))

        for (const emp of employees) {
          if (existingEmpIds.has(emp.id)) {
            skippedCount++
            continue
          }
          const baseSalary = roundCurrency(Number(emp.salary ?? 0))
          await tx.payroll_records.create({
            data: {
              agency_id: agencyId,
              employee_id: emp.id,
              period_year: year,
              period_month: month,
              base_salary: baseSalary,
              bonus_amount: 0,
              deduction_amount: 0,
              employer_tax_sgk: 0,
              net_payable: baseSalary,
              status: 'pending',
              payment_method: 'bank_transfer',
            },
          })
          createdCount++
        }
      },
      { isolationLevel: 'Serializable' }
    )

    revalidateFinancePaths()
    return { success: true, createdCount, skippedCount }
  } catch (err: unknown) {
    return { error: getFinanceErrorMessage(err, 'Bordro kayıtları oluşturulamadı.') }
  }
}

export async function updatePayrollItemAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }
  const agencyId = owner.agencyId

  const payrollId = getFormString(formData, 'payroll_id')
  const baseSalaryRaw = parseNonNegativeNumber(getFormString(formData, 'base_salary'), 'Baz maaş')
  const bonusRaw = parseNonNegativeNumber(getFormString(formData, 'bonus_amount'), 'Prim / ek ödeme')
  const deductionRaw = parseNonNegativeNumber(getFormString(formData, 'deduction_amount'), 'Kesinti / avans')
  const employerSgkRaw = parseNonNegativeNumber(getFormString(formData, 'employer_tax_sgk'), 'İşveren SGK/Vergi maliyeti')
  const paymentMethod = parsePaymentMethod(getFormString(formData, 'payment_method'))
  const note = getFormString(formData, 'note')

  if (!payrollId) return { error: 'Bordro kimliği eksik.' }
  if (typeof baseSalaryRaw === 'string') return { error: baseSalaryRaw }
  if (typeof bonusRaw === 'string') return { error: bonusRaw }
  if (typeof deductionRaw === 'string') return { error: deductionRaw }
  if (typeof employerSgkRaw === 'string') return { error: employerSgkRaw }

  const baseSalary = roundCurrency(baseSalaryRaw)
  const bonusAmount = roundCurrency(bonusRaw)
  const deductionAmount = roundCurrency(deductionRaw)
  const employerSgk = roundCurrency(employerSgkRaw)

  const grossPay = roundCurrency(baseSalary + bonusAmount)
  if (deductionAmount > grossPay) {
    return { error: 'Kesinti / avans tutarı toplam maaş ve prim tutarını aşamaz.' }
  }

  const netPayable = roundCurrency(grossPay - deductionAmount)
  const totalOutflow = roundCurrency(netPayable + employerSgk)
  const todayIso = new Date().toISOString().slice(0, 10)

  try {
    await prisma.$transaction(
      async (tx) => {
        const existing = await tx.payroll_records.findFirst({
          where: { id: payrollId, agency_id: agencyId },
          include: { profiles: { select: { first_name: true, last_name: true } } },
        })
        if (!existing) {
          throw new Error('Bordro kaydı bulunamadı.')
        }

        const empName =
          [existing.profiles.first_name, existing.profiles.last_name].filter(Boolean).join(' ') ||
          'Çalışan'

        await tx.payroll_records.update({
          where: { id: existing.id },
          data: {
            base_salary: baseSalary,
            bonus_amount: bonusAmount,
            deduction_amount: deductionAmount,
            employer_tax_sgk: employerSgk,
            net_payable: netPayable,
            payment_method: paymentMethod,
            note: note ? note.slice(0, 2000) : null,
            updated_at: new Date(),
          },
        })

        if (existing.status === 'paid') {
          const desc = `${existing.period_year}/${String(existing.period_month).padStart(2, '0')} Maaş & Bordro – ${empName}${
            employerSgk > 0 ? ' (Net + SGK)' : ''
          }`

          if (totalOutflow <= 0) {
            await tx.transactions.deleteMany({
              where: { payroll_id: existing.id, agency_id: agencyId },
            })
          } else {
            const updatedTx = await tx.transactions.updateMany({
              where: { payroll_id: existing.id, agency_id: agencyId },
              data: {
                amount: totalOutflow,
                payment_method: paymentMethod,
                description: desc,
              },
            })

            if (updatedTx.count === 0) {
              await tx.transactions.create({
                data: {
                  agency_id: agencyId,
                  employee_id: existing.employee_id,
                  payroll_id: existing.id,
                  type: 'expense',
                  category: 'salary',
                  status: 'completed',
                  amount: totalOutflow,
                  payment_method: paymentMethod,
                  transaction_date: new Date(`${todayIso}T00:00:00.000Z`),
                  description: desc,
                },
              })
            }
          }
        }
      },
      { isolationLevel: 'Serializable' }
    )

    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    return { error: getFinanceErrorMessage(err, 'Bordro güncellenirken hata oluştu.') }
  }
}

export async function togglePayrollPaidAction(
  payrollId: string,
  markPaid: boolean
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }
  const agencyId = owner.agencyId
  const todayIso = new Date().toISOString().slice(0, 10)

  try {
    await prisma.$transaction(
      async (tx) => {
        const record = await tx.payroll_records.findFirst({
          where: { id: payrollId, agency_id: agencyId },
          include: { profiles: { select: { first_name: true, last_name: true } } },
        })
        if (!record) {
          throw new Error('Bordro kaydı bulunamadı.')
        }
        if (markPaid && record.status === 'paid') return
        if (!markPaid && record.status === 'pending') return

        const empName =
          [record.profiles.first_name, record.profiles.last_name].filter(Boolean).join(' ') ||
          'Çalışan'
        const totalOutflow = roundCurrency(
          Number(record.net_payable) + Number(record.employer_tax_sgk)
        )

        const updated = await tx.payroll_records.updateMany({
          where: { id: record.id, agency_id: agencyId, status: record.status },
          data: {
            status: markPaid ? ('paid' as payroll_status) : ('pending' as payroll_status),
            paid_at: markPaid ? new Date() : null,
            updated_at: new Date(),
          },
        })
        if (updated.count !== 1) {
          throw new Error('Bordro durumu başka bir işlem tarafından güncellendi.')
        }

        await tx.transactions.deleteMany({
          where: { payroll_id: record.id, agency_id: agencyId },
        })

        if (markPaid && totalOutflow > 0) {
          await tx.transactions.create({
            data: {
              agency_id: agencyId,
              employee_id: record.employee_id,
              payroll_id: record.id,
              type: 'expense',
              category: 'salary',
              status: 'completed',
              amount: totalOutflow,
              payment_method: record.payment_method ?? 'bank_transfer',
              transaction_date: new Date(`${todayIso}T00:00:00.000Z`),
              description: `${record.period_year}/${String(record.period_month).padStart(2, '0')} Maaş Ödemesi – ${empName}${
                Number(record.employer_tax_sgk) > 0 ? ' (Net + SGK)' : ''
              }`,
            },
          })
        }
      },
      { isolationLevel: 'Serializable' }
    )

    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    return { error: getFinanceErrorMessage(err, 'Maaş durumu güncellenemedi.') }
  }
}

export async function payAllPendingPayrollAction(
  year: number,
  month: number
): Promise<{ success?: boolean; paidCount?: number; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }
  const agencyId = owner.agencyId

  if (!Number.isInteger(year) || year < 2020 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) {
    return { error: 'Geçersiz bordro dönemi.' }
  }

  const todayIso = new Date().toISOString().slice(0, 10)

  try {
    const paidCount = await prisma.$transaction(
      async (tx) => {
        const pendingRecords = await tx.payroll_records.findMany({
          where: {
            agency_id: agencyId,
            period_year: year,
            period_month: month,
            status: 'pending',
          },
          include: { profiles: { select: { first_name: true, last_name: true } } },
        })

        if (pendingRecords.length === 0) {
          throw new Error('Bu dönem için bekleyen maaş ödemesi bulunmuyor.')
        }

        let processed = 0
        for (const record of pendingRecords) {
          const updated = await tx.payroll_records.updateMany({
            where: { id: record.id, agency_id: agencyId, status: 'pending' },
            data: {
              status: 'paid',
              paid_at: new Date(),
              updated_at: new Date(),
            },
          })
          if (updated.count !== 1) continue
          processed++

          const totalOutflow = roundCurrency(
            Number(record.net_payable) + Number(record.employer_tax_sgk)
          )
          if (totalOutflow > 0) {
            const empName =
              [record.profiles.first_name, record.profiles.last_name].filter(Boolean).join(' ') ||
              'Çalışan'
            await tx.transactions.deleteMany({
              where: { payroll_id: record.id, agency_id: agencyId },
            })
            await tx.transactions.create({
              data: {
                agency_id: agencyId,
                employee_id: record.employee_id,
                payroll_id: record.id,
                type: 'expense',
                category: 'salary',
                status: 'completed',
                amount: totalOutflow,
                payment_method: record.payment_method ?? 'bank_transfer',
                transaction_date: new Date(`${todayIso}T00:00:00.000Z`),
                description: `${record.period_year}/${String(record.period_month).padStart(2, '0')} Maaş Ödemesi – ${empName}`,
              },
            })
          }
        }
        return processed
      },
      { isolationLevel: 'Serializable' }
    )

    revalidateFinancePaths()
    return { success: true, paidCount }
  } catch (err: unknown) {
    return { error: getFinanceErrorMessage(err, 'Toplu maaş onayı sırasında hata oluştu.') }
  }
}

export async function deletePayrollRecordAction(
  payrollId: string
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }

  const existing = await prisma.payroll_records.findFirst({
    where: { id: payrollId, agency_id: owner.agencyId },
    select: { id: true },
  })
  if (!existing) return { error: 'Bordro kaydı bulunamadı.' }

  try {
    await prisma.payroll_records.delete({ where: { id: payrollId } })
    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Bordro silinemedi.'
    return { error: msg }
  }
}

// ============================================================================
// 3. VERGİ & SGK BEYAN TAKİP AKSİYONLARI (TAX RECORDS)
// ============================================================================

const TAX_TYPE_LABELS: Record<tax_record_type, string> = {
  kdv: 'KDV Beyannamesi',
  muhtasar_stopaj: 'Muhtasar & Prim Hizmet (Stopaj)',
  sgk_prim: 'SGK Prim Ödemesi',
  gecici_vergi: 'Geçici Vergi',
  kurumlar_gelir: 'Kurumlar / Gelir Vergisi',
  damga_vergisi: 'Damga Vergisi',
  other: 'Diğer Vergi & Harç',
}

export async function createTaxRecordAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }
  const agencyId = owner.agencyId

  const taxTypeStr = getFormString(formData, 'tax_type')
  const periodLabel = getFormString(formData, 'period_label')
  const dueDateStr = getFormString(formData, 'due_date')
  const amountStr = getFormString(formData, 'amount')
  const statusStr = getFormString(formData, 'status') || 'pending'
  const paymentMethod = parsePaymentMethod(getFormString(formData, 'payment_method'))
  const referenceNo = getFormString(formData, 'reference_no')
  const notes = getFormString(formData, 'notes')

  const allowedTypes = Object.values(tax_record_type) as string[]
  if (!allowedTypes.includes(taxTypeStr)) {
    return { error: 'Geçerli bir vergi türü seçilmelidir.' }
  }

  if (!periodLabel || periodLabel.length > 100) {
    return { error: 'Vergilendirme dönemi zorunludur (örn: Kasım 2026).' }
  }

  const dueErr = validateDate(dueDateStr)
  if (dueErr) return { error: `Son ödeme tarihi: ${dueErr}` }

  const amountRaw = parseNonNegativeNumber(amountStr, 'Vergi tutarı')
  if (typeof amountRaw === 'string') return { error: amountRaw }
  const amount = roundCurrency(amountRaw)
  if (amount <= 0) return { error: 'Vergi tutarı 0\'dan büyük olmalıdır.' }

  const allowedStatuses = Object.values(tax_record_status) as string[]
  const status: tax_record_status = allowedStatuses.includes(statusStr)
    ? (statusStr as tax_record_status)
    : 'pending'
  const taxType = taxTypeStr as tax_record_type

  try {
    await prisma.$transaction(async (tx) => {
      const rec = await tx.tax_records.create({
        data: {
          agency_id: agencyId,
          tax_type: taxType,
          period_label: periodLabel,
          due_date: new Date(`${dueDateStr}T00:00:00.000Z`),
          amount,
          status,
          paid_at: status === 'paid' ? new Date() : null,
          payment_method: paymentMethod,
          reference_no: referenceNo || null,
          notes: notes || null,
        },
      })

      if (status === 'paid') {
        await tx.transactions.create({
          data: {
            agency_id: agencyId,
            tax_record_id: rec.id,
            type: 'expense',
            category: 'tax_payment',
            status: 'completed',
            amount,
            payment_method: paymentMethod,
            transaction_date: new Date(`${dueDateStr}T00:00:00.000Z`),
            description: `${TAX_TYPE_LABELS[taxType]} (${periodLabel})${referenceNo ? ` – Tahakkuk: ${referenceNo}` : ''}`,
          },
        })
      }
    })

    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Vergi kaydı eklenemedi.'
    return { error: msg }
  }
}

export async function toggleTaxPaidAction(
  taxId: string,
  markPaid: boolean
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }
  const agencyId = owner.agencyId
  const todayIso = new Date().toISOString().slice(0, 10)

  try {
    await prisma.$transaction(
      async (tx) => {
        const record = await tx.tax_records.findFirst({
          where: { id: taxId, agency_id: agencyId },
        })
        if (!record) {
          throw new Error('Vergi kaydı bulunamadı.')
        }
        if (markPaid && record.status === 'paid') return
        if (!markPaid && record.status !== 'paid') return

        const dueIso = record.due_date.toISOString().slice(0, 10)
        const revertedStatus: tax_record_status = dueIso < todayIso ? 'overdue' : 'pending'

        const updated = await tx.tax_records.updateMany({
          where: { id: record.id, agency_id: agencyId, status: record.status },
          data: {
            status: markPaid ? 'paid' : revertedStatus,
            paid_at: markPaid ? new Date() : null,
            updated_at: new Date(),
          },
        })
        if (updated.count !== 1) {
          throw new Error('Vergi durumu başka bir işlem tarafından güncellendi.')
        }

        await tx.transactions.deleteMany({
          where: { tax_record_id: record.id, agency_id: agencyId },
        })

        if (markPaid) {
          await tx.transactions.create({
            data: {
              agency_id: agencyId,
              tax_record_id: record.id,
              type: 'expense',
              category: 'tax_payment',
              status: 'completed',
              amount: record.amount,
              payment_method: record.payment_method ?? 'bank_transfer',
              transaction_date: new Date(`${todayIso}T00:00:00.000Z`),
              description: `${TAX_TYPE_LABELS[record.tax_type]} (${record.period_label})`,
            },
          })
        }
      },
      { isolationLevel: 'Serializable' }
    )

    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    return { error: getFinanceErrorMessage(err, 'Vergi durumu güncellenemedi.') }
  }
}

export async function deleteTaxRecordAction(
  taxId: string
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }

  const existing = await prisma.tax_records.findFirst({
    where: { id: taxId, agency_id: owner.agencyId },
    select: { id: true },
  })
  if (!existing) return { error: 'Vergi kaydı bulunamadı.' }

  try {
    await prisma.tax_records.delete({ where: { id: taxId } })
    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Vergi kaydı silinemedi.'
    return { error: msg }
  }
}

// ============================================================================
// 4. GENEL GELİR / GİDER DEFTERİ AKSİYONLARI (TRANSACTIONS)
// ============================================================================

export async function createFinanceTransactionAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }
  const agencyId = owner.agencyId

  const typeStr = getFormString(formData, 'type')
  const categoryStr = getFormString(formData, 'category')
  const amountStr = getFormString(formData, 'amount')
  const taxRateStr = getFormString(formData, 'tax_rate') || '0'
  const transactionDateStr = getFormString(formData, 'transaction_date')
  const brandIdRaw = getFormString(formData, 'brand_id')
  const paymentMethod = parsePaymentMethod(getFormString(formData, 'payment_method'))
  const isRecurring = getFormString(formData, 'is_recurring') === 'true'
  const statusStr = getFormString(formData, 'status') || 'completed'
  const description = getFormString(formData, 'description')

  const validTypes = Object.values(transaction_type) as string[]
  const validCategories = Object.values(transaction_category) as string[]

  if (!validTypes.includes(typeStr)) {
    return { error: 'Geçerli bir işlem türü (Gelir / Gider) seçilmelidir.' }
  }
  if (!validCategories.includes(categoryStr)) {
    return { error: 'Geçerli bir kategori seçilmelidir.' }
  }

  const amountRaw = parseNonNegativeNumber(amountStr, 'Tutar')
  if (typeof amountRaw === 'string') return { error: amountRaw }
  const amount = roundCurrency(amountRaw)
  if (amount <= 0) return { error: 'Tutar 0\'dan büyük olmalıdır.' }

  const taxRate = Number(taxRateStr)
  if (![0, 1, 10, 20].includes(taxRate)) {
    return { error: 'Geçerli bir KDV oranı seçilmelidir.' }
  }

  const dateErr = validateDate(transactionDateStr)
  if (dateErr) return { error: dateErr }

  let validBrandId: string | null = null
  if (brandIdRaw) {
    const brand = await prisma.brands.findFirst({
      where: { id: brandIdRaw, agency_id: agencyId },
      select: { id: true },
    })
    if (!brand) return { error: 'Seçilen marka ajansınıza ait değil.' }
    validBrandId = brand.id
  }

  // Girilen toplam tutar içinden KDV payını iç yüzde ile ayıkla
  const taxAmount =
    taxRate > 0 ? roundCurrency(amount - amount / (1 + taxRate / 100)) : 0

  if (!['completed', 'pending'].includes(statusStr)) {
    return { error: 'Geçerli bir ödeme durumu seçilmelidir.' }
  }
  const txStatus: transaction_status = statusStr === 'pending' ? 'pending' : 'completed'

  try {
    await prisma.transactions.create({
      data: {
        agency_id: agencyId,
        brand_id: validBrandId,
        type: typeStr as transaction_type,
        category: categoryStr as transaction_category,
        status: txStatus,
        amount,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        payment_method: paymentMethod,
        is_recurring: isRecurring,
        description: description || null,
        transaction_date: new Date(`${transactionDateStr}T00:00:00.000Z`),
      },
    })

    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gelir/gider hareketi kaydedilemedi.'
    return { error: msg }
  }
}

export async function deleteFinanceTransactionAction(
  transactionId: string
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }
  const agencyId = owner.agencyId

  const existing = await prisma.transactions.findFirst({
    where: { id: transactionId, agency_id: agencyId },
    select: {
      id: true,
      invoice_id: true,
      payroll_id: true,
      tax_record_id: true,
    },
  })
  if (!existing) return { error: 'Finansal hareket bulunamadı.' }

  try {
    await prisma.$transaction(async (tx) => {
      // Otomatik bağlı bir kayıttan üretildiyse kaynak kaydı da tekrar 'pending' durumuna çek
      if (existing.invoice_id) {
        await tx.invoices.updateMany({
          where: { id: existing.invoice_id, agency_id: agencyId },
          data: { status: 'pending', paid_at: null, updated_at: new Date() },
        })
      }
      if (existing.payroll_id) {
        await tx.payroll_records.updateMany({
          where: { id: existing.payroll_id, agency_id: agencyId },
          data: { status: 'pending', paid_at: null, updated_at: new Date() },
        })
      }
      if (existing.tax_record_id) {
        await tx.tax_records.updateMany({
          where: { id: existing.tax_record_id, agency_id: agencyId },
          data: { status: 'pending', paid_at: null, updated_at: new Date() },
        })
      }

      await tx.transactions.delete({ where: { id: existing.id } })
    })

    revalidateFinancePaths()
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Finansal hareket silinemedi.'
    return { error: msg }
  }
}
