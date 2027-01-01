'use client'

import { useActionState, useState } from 'react'
import {
  X,
  Receipt,
  Wallet,
  Landmark,
  Users,
  Printer,
  Check,
  Loader2,
  AlertCircle,
  Calculator,
} from 'lucide-react'
import {
  formatTRY,
  MONTH_NAMES_TR,
  PAYMENT_METHOD_LABELS,
  TAX_TYPE_LABELS,
  TRANSACTION_CATEGORY_LABELS,
  type AgencyBillingProfile,
  type FinanceBrandOption,
  type InvoiceDTO,
  type PaymentMethod,
  type PayrollRecordDTO,
  type TaxRecordType,
  type TransactionCategory,
} from '../types'
import {
  createInvoiceAction,
  createFinanceTransactionAction,
  createTaxRecordAction,
  updatePayrollItemAction,
} from '@/app/actions/finance'
import { getLocalDateString } from '@/lib/utils'
import { formatDateWithSettings, getSavedSettings } from '@/lib/settings'
import { translateStringToEn } from '@/lib/i18n'
import { getCurrencySymbol, type CurrencyCode } from '@/lib/currency'

function escapeHtml(val: string | null | undefined): string {
  if (!val) return ''
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// ============================================================================
// 1. FATURA OLUŞTURMA MODALI
// ============================================================================

interface CreateInvoiceModalProps {
  isOpen: boolean
  currency: CurrencyCode
  defaultDirection: 'outgoing' | 'incoming'
  suggestedInvoiceNumber: string
  brands: FinanceBrandOption[]
  onClose: () => void
  onSuccess: (msg: string) => void
}

export function CreateInvoiceModal(props: CreateInvoiceModalProps) {
  if (!props.isOpen) return null
  return (
    <CreateInvoiceModalContent
      key={`${props.defaultDirection}-${props.suggestedInvoiceNumber}`}
      currency={props.currency}
      defaultDirection={props.defaultDirection}
      suggestedInvoiceNumber={props.suggestedInvoiceNumber}
      brands={props.brands}
      onClose={props.onClose}
      onSuccess={props.onSuccess}
    />
  )
}

function CreateInvoiceModalContent({
  currency,
  defaultDirection,
  suggestedInvoiceNumber,
  brands,
  onClose,
  onSuccess,
}: Omit<CreateInvoiceModalProps, 'isOpen'>) {
  const fmt = (n: number) => formatTRY(n, currency)
  const currencySymbol = getCurrencySymbol(currency)
  const [direction, setDirection] = useState<'outgoing' | 'incoming'>(defaultDirection)
  const [invoiceNumber, setInvoiceNumber] = useState(suggestedInvoiceNumber)
  const [brandId, setBrandId] = useState('')
  const [counterpartyName, setCounterpartyName] = useState('')
  const [taxOffice, setTaxOffice] = useState('')
  const [taxId, setTaxId] = useState('')
  const [title, setTitle] = useState('')
  const [subtotal, setSubtotal] = useState('')
  const [taxRate, setTaxRate] = useState<number>(20)
  const [withholding, setWithholding] = useState('0')
  const [status, setStatus] = useState('pending')
  const [issueDate, setIssueDate] = useState(() => getLocalDateString())
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 15)
    return getLocalDateString(d)
  })
  const [expenseCategory, setExpenseCategory] = useState<TransactionCategory>('software_tool')

  const handleBrandSelect = (selectedId: string) => {
    setBrandId(selectedId)
    const found = brands.find((b) => b.id === selectedId)
    if (found) {
      setCounterpartyName(found.billingTitle || found.name)
      setTaxOffice(found.taxOffice || '')
      setTaxId(found.taxId || '')
      if (found.monthlyFee > 0 && !subtotal) {
        setSubtotal(String(found.monthlyFee))
      }
      if (!title) {
        const now = new Date()
        setTitle(`${MONTH_NAMES_TR[now.getMonth()]} ${now.getFullYear()} Sosyal Medya Hizmet Bedeli`)
      }
    }
  }

  const numSubtotal = Number(subtotal) || 0
  const numWithholding = Number(withholding) || 0
  const calcTax = Math.round(numSubtotal * (taxRate / 100) * 100) / 100
  const calcTotal = Math.max(0, Math.round((numSubtotal + calcTax - numWithholding) * 100) / 100)

  const [state, formAction, isPending] = useActionState(
    async (prev: { success?: boolean; error?: string } | null, formData: FormData) => {
      const res = await createInvoiceAction(prev, formData)
      if (res.success) {
        onSuccess(`Fatura #${invoiceNumber} başarıyla kaydedildi.`)
        onClose()
      }
      return res
    },
    null
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-[#272b37]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Yeni Fatura Kaydı Oluştur
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer dark:hover:bg-[#222632]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {state?.error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{state.error}</span>
          </div>
        )}

        <form action={formAction} className="space-y-4">
          {/* Yön Seçici */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-[#1a1d25]">
            <button
              type="button"
              onClick={() => setDirection('outgoing')}
              className={`rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                direction === 'outgoing'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Giden Fatura (Müşteriye Satış +)
            </button>
            <button
              type="button"
              onClick={() => setDirection('incoming')}
              className={`rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                direction === 'incoming'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Gelen Fatura (Alış / Gider -)
            </button>
          </div>
          <input type="hidden" name="direction" value={direction} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Fatura Numarası <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="invoice_number"
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-mono font-bold text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            {direction === 'outgoing' ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Müşteri Markası (Otomatik Doldur)
                </label>
                <select
                  name="brand_id"
                  value={brandId}
                  onChange={(e) => handleBrandSelect(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 outline-none focus:border-indigo-500 cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                >
                  <option value="">Bağımsız / Marka Seçiniz...</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({fmt(b.monthlyFee)})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Gider Kategorisi
                </label>
                <select
                  name="expense_category"
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value as TransactionCategory)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 outline-none focus:border-indigo-500 cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                >
                  <option value="software_tool">Yazılım & SaaS Abonelik</option>
                  <option value="office">Ofis, Kira & Genel Gider</option>
                  <option value="marketing_ads">Reklam & Medya Harcaması</option>
                  <option value="freelance_subcontractor">Freelance & Dış Prodüksiyon</option>
                  <option value="equipment">Ekipman & Donanım</option>
                  <option value="other">Diğer Gider</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Muhatap / Resmi Unvan <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="counterparty_name"
                required
                value={counterpartyName}
                onChange={(e) => setCounterpartyName(e.target.value)}
                placeholder="Örn: ABC Teknoloji A.Ş."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Vergi Dairesi
              </label>
              <input
                type="text"
                name="counterparty_tax_office"
                value={taxOffice}
                onChange={(e) => setTaxOffice(e.target.value)}
                placeholder="Maslak V.D."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                VKN / TCKN
              </label>
              <input
                type="text"
                name="counterparty_tax_id"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="1234567890"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Fatura Kalem Başlığı / Açıklaması <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: Kasım 2026 Sosyal Medya Yönetimi & Video Prodüksiyon Hizmeti"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                KDV Hariç Net Tutar ({currencySymbol}) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                name="subtotal"
                min="0.01"
                step="0.01"
                required
                value={subtotal}
                onChange={(e) => setSubtotal(e.target.value)}
                placeholder="25000"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                KDV Oranı (%)
              </label>
              <select
                name="tax_rate"
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 outline-none focus:border-indigo-500 cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                <option value={20}>%20 KDV</option>
                <option value={10}>%10 KDV</option>
                <option value={1}>%1 KDV</option>
                <option value={0}>%0 (KDV İstisna)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Stopaj / Tevkifat Kesintisi ({currencySymbol})
              </label>
              <input
                type="number"
                name="withholding_amount"
                min="0"
                step="0.01"
                value={withholding}
                onChange={(e) => setWithholding(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          {/* Canlı Hesaplama Kutusu */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-xs dark:border-indigo-900/40 dark:bg-indigo-950/30">
            <div className="space-x-3 text-slate-600 dark:text-slate-300">
              <span>Net: <strong>{fmt(numSubtotal)}</strong></span>
              <span>+ KDV: <strong>{fmt(calcTax)}</strong></span>
              {numWithholding > 0 && (
                <span>- Stopaj: <strong>{fmt(numWithholding)}</strong></span>
              )}
            </div>
            <div className="text-sm font-black text-indigo-700 tabular-nums dark:text-indigo-300">
              Genel Toplam: {fmt(calcTotal)}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Fatura Tarihi
              </label>
              <input
                type="date"
                name="issue_date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Son Ödeme (Vade)
              </label>
              <input
                type="date"
                name="due_date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ödeme Durumu
              </label>
              <select
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                <option value="pending">Vadesi Bekliyor</option>
                <option value="paid">Tahsil Edildi / Ödendi</option>
                <option value="draft">Taslak</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ödeme Yöntemi
              </label>
              <select
                name="payment_method"
                defaultValue="bank_transfer"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                {(Object.entries(PAYMENT_METHOD_LABELS) as [PaymentMethod, string][]).map(
                  ([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              İç Not / Açıklama
            </label>
            <input
              type="text"
              name="notes"
              placeholder="Opsiyonel tahsilat veya sözleşme notu..."
              className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-[#272b37]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-[#272b37] dark:text-slate-300 dark:hover:bg-[#222632]"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              <span>Faturayı Kaydet</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ============================================================================
// 2. YAZDIRILABİLİR / PDF FATURA ÖZETİ MODALI
// ============================================================================

interface PrintableInvoiceModalProps {
  invoice: InvoiceDTO | null
  agency: AgencyBillingProfile
  onClose: () => void
}

export function PrintableInvoiceModal({
  invoice,
  agency,
  onClose,
}: PrintableInvoiceModalProps) {
  if (!invoice) return null
  const fmt = (n: number) => formatTRY(n, agency.currency)

  const handlePrintWindow = () => {
    const win = window.open('', '_blank', 'width=860,height=920')
    if (!win) return

    const issuerTitle =
      invoice.direction === 'outgoing' ? agency.name : invoice.counterpartyName
    const issuerTax =
      invoice.direction === 'outgoing'
        ? `${agency.taxOffice || '-'} / ${agency.taxId || '-'}`
        : `${invoice.counterpartyTaxOffice || '-'} / ${invoice.counterpartyTaxId || '-'}`
    const issuerAddress = invoice.direction === 'outgoing' ? agency.address : ''

    const recipientTitle =
      invoice.direction === 'outgoing' ? invoice.counterpartyName : agency.name
    const recipientTax =
      invoice.direction === 'outgoing'
        ? `${invoice.counterpartyTaxOffice || '-'} / ${invoice.counterpartyTaxId || '-'}`
        : `${agency.taxOffice || '-'} / ${agency.taxId || '-'}`

    const isEn = getSavedSettings().language === 'en'
    const paymentLabel = isEn
      ? translateStringToEn(PAYMENT_METHOD_LABELS[invoice.paymentMethod])
      : PAYMENT_METHOD_LABELS[invoice.paymentMethod]

    const html = `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'tr'}">
<head>
  <meta charset="UTF-8" />
  <title>${isEn ? 'Invoice Summary' : 'Fatura Özeti'} - ${escapeHtml(invoice.invoiceNumber)}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; line-height: 1.5; margin: 0; padding: 24px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 24px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; background: #eef2ff; color: #4338ca; }
    .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 28px; }
    .box { border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; background: #f8fafc; }
    .box h4 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; color: #64748b; letter-spacing: 0.05em; }
    .box p { margin: 2px 0; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    th { background: #f1f5f9; text-align: left; padding: 10px 12px; font-size: 11px; text-transform: uppercase; color: #475569; border-bottom: 1px solid #cbd5e1; }
    td { padding: 14px 12px; font-size: 13px; border-bottom: 1px solid #e2e8f0; }
    .totals { margin-left: auto; width: 290px; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; }
    .totals-final { display: flex; justify-content: space-between; padding: 12px 0; border-top: 2px solid #0f172a; font-size: 16px; font-weight: 800; margin-top: 6px; }
    .footer { margin-top: 40px; padding-top: 14px; border-top: 1px dashed #cbd5e1; font-size: 11px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <span class="badge">${
        isEn
          ? invoice.direction === 'outgoing'
            ? 'SALES INVOICE SUMMARY'
            : 'VENDOR / EXPENSE BILL SUMMARY'
          : invoice.direction === 'outgoing'
          ? 'HİZMET SATIŞ FATURA ÖZETİ'
          : 'GİDER / ALIŞ FATURA ÖZETİ'
      }</span>
      <h1 style="margin: 8px 0 2px; font-size: 22px;">#${escapeHtml(invoice.invoiceNumber)}</h1>
      <p style="margin: 0; font-size: 12px; color: #64748b;">${isEn ? 'Status' : 'Durum'}: ${
        invoice.effectiveStatus === 'paid'
          ? isEn
            ? 'Paid / Collected'
            : 'Ödendi / Tahsil Edildi'
          : isEn
          ? 'Payment Pending'
          : 'Ödeme Bekliyor'
      }</p>
    </div>
    <div style="text-align: right; font-size: 13px;">
      <p style="margin: 2px 0;"><strong>${isEn ? 'Issue Date' : 'Fatura Tarihi'}:</strong> ${escapeHtml(formatDateWithSettings(invoice.issueDate))}</p>
      <p style="margin: 2px 0;"><strong>${isEn ? 'Due Date' : 'Son Ödeme (Vade)'}:</strong> ${escapeHtml(formatDateWithSettings(invoice.dueDate))}</p>
      <p style="margin: 2px 0;"><strong>${isEn ? 'Payment Channel' : 'Ödeme Kanalı'}:</strong> ${escapeHtml(paymentLabel)}</p>
    </div>
  </div>

  <div class="parties">
    <div class="box">
      <h4>${isEn ? 'Issued By (Seller)' : 'Düzenleyen (Satıcı)'}</h4>
      <p><strong>${escapeHtml(issuerTitle)}</strong></p>
      <p>${isEn ? 'Tax Office / ID' : 'Vergi Dairesi / VKN'}: ${escapeHtml(issuerTax)}</p>
      ${issuerAddress ? `<p>${escapeHtml(issuerAddress)}</p>` : ''}
    </div>
    <div class="box">
      <h4>${isEn ? 'Bill To (Recipient)' : 'Sayın (Alıcı / Muhatap)'}</h4>
      <p><strong>${escapeHtml(recipientTitle)}</strong></p>
      <p>${isEn ? 'Tax Office / ID' : 'Vergi Dairesi / VKN'}: ${escapeHtml(recipientTax)}</p>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>${isEn ? 'Service / Line Description' : 'Hizmet / Kalem Açıklaması'}</th>
        <th style="text-align: right;">${isEn ? 'VAT Rate' : 'KDV Oranı'}</th>
        <th style="text-align: right;">${isEn ? 'Net Amount' : 'Birim / Net Tutar'}</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <strong>${escapeHtml(invoice.title)}</strong>
          ${invoice.notes ? `<div style="font-size: 11px; color: #64748b; margin-top: 4px;">${escapeHtml(invoice.notes)}</div>` : ''}
        </td>
        <td style="text-align: right;">${isEn ? `${invoice.taxRate}%` : `%${invoice.taxRate}`}</td>
        <td style="text-align: right; font-weight: 700;">${escapeHtml(fmt(invoice.subtotal))}</td>
      </tr>
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-row">
      <span>${isEn ? 'Subtotal (Excl. VAT):' : 'Ara Toplam (KDV Hariç):'}</span>
      <strong>${escapeHtml(fmt(invoice.subtotal))}</strong>
    </div>
    <div class="totals-row">
      <span>${isEn ? `VAT (${invoice.taxRate}%):` : `Hesaplanan KDV (%${invoice.taxRate}):`}</span>
      <strong>${escapeHtml(fmt(invoice.taxAmount))}</strong>
    </div>
    ${
      invoice.withholdingAmount > 0
        ? `<div class="totals-row"><span>${isEn ? 'Withholding Deduction:' : 'Stopaj / Tevkifat Kesintisi:'}</span><strong>-${escapeHtml(fmt(invoice.withholdingAmount))}</strong></div>`
        : ''
    }
    <div class="totals-final">
      <span>${isEn ? 'Grand Total:' : 'Genel Toplam:'}</span>
      <span>${escapeHtml(fmt(invoice.totalAmount))}</span>
    </div>
  </div>

  <div class="footer">
    ${
      isEn
        ? `Generated by ${escapeHtml(agency.name)} via SMAUP Finance Management.`
        : `Bu belge ${escapeHtml(agency.name)} tarafından SMAUP Finans Yönetimi üzerinden oluşturulmuştur.`
    }
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`

    win.document.open()
    win.document.write(html)
    win.document.close()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-[#272b37]">
          <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
            #{invoice.invoiceNumber} — {invoice.counterpartyName}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer dark:hover:bg-[#222632]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="my-4 space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 text-xs dark:border-[#272b37] dark:bg-[#1a1d25]">
          <div className="flex justify-between">
            <span className="text-slate-500">Hizmet / Açıklama:</span>
            <span className="font-bold text-slate-900 dark:text-slate-100 text-right max-w-70">
              {invoice.title}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Fatura / Vade Tarihi:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {formatDateWithSettings(invoice.issueDate)} → {formatDateWithSettings(invoice.dueDate)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Vergi Dairesi / VKN:</span>
            <span className="font-mono text-slate-700 dark:text-slate-300">
              {invoice.counterpartyTaxOffice || '-'} / {invoice.counterpartyTaxId || '-'}
            </span>
          </div>
          <div className="border-t border-slate-200/80 pt-2.5 space-y-1 dark:border-[#272b37]">
            <div className="flex justify-between">
              <span className="text-slate-500">Net Tutar:</span>
              <span className="font-semibold tabular-nums">{fmt(invoice.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">KDV (%{invoice.taxRate}):</span>
              <span className="font-semibold tabular-nums">{fmt(invoice.taxAmount)}</span>
            </div>
            {invoice.withholdingAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Stopaj Kesintisi:</span>
                <span className="font-semibold tabular-nums text-rose-600">
                  -{fmt(invoice.withholdingAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-1.5 text-sm font-black text-slate-900 dark:text-slate-100">
              <span>Genel Toplam:</span>
              <span className="tabular-nums">{fmt(invoice.totalAmount)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-[#272b37] dark:text-slate-300"
          >
            Kapat
          </button>
          <button
            type="button"
            onClick={handlePrintWindow}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Yazdır / PDF Olarak Kaydet</span>
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// 3. GELİR / GİDER HAREKETİ EKLEME MODALI
// ============================================================================

interface CreateTransactionModalProps {
  isOpen: boolean
  currency: CurrencyCode
  defaultType: 'expense' | 'income'
  brands: FinanceBrandOption[]
  onClose: () => void
  onSuccess: (msg: string) => void
}

export function CreateTransactionModal(props: CreateTransactionModalProps) {
  if (!props.isOpen) return null
  return (
    <CreateTransactionModalContent
      key={props.defaultType}
      currency={props.currency}
      defaultType={props.defaultType}
      brands={props.brands}
      onClose={props.onClose}
      onSuccess={props.onSuccess}
    />
  )
}

function CreateTransactionModalContent({
  currency,
  defaultType,
  brands,
  onClose,
  onSuccess,
}: Omit<CreateTransactionModalProps, 'isOpen'>) {
  const fmt = (n: number) => formatTRY(n, currency)
  const currencySymbol = getCurrencySymbol(currency)
  const [type, setType] = useState<'expense' | 'income'>(defaultType)
  const [category, setCategory] = useState<TransactionCategory>(
    defaultType === 'income' ? 'client_payment' : 'software_tool'
  )
  const [amount, setAmount] = useState('')
  const [taxRate, setTaxRate] = useState(20)
  const [isRecurring, setIsRecurring] = useState(false)

  const numAmount = Number(amount) || 0
  const includedVat =
    taxRate > 0 ? Math.round((numAmount - numAmount / (1 + taxRate / 100)) * 100) / 100 : 0

  const [state, formAction, isPending] = useActionState(
    async (prev: { success?: boolean; error?: string } | null, formData: FormData) => {
      const res = await createFinanceTransactionAction(prev, formData)
      if (res.success) {
        onSuccess('Finansal hareket başarıyla kaydedildi.')
        onClose()
      }
      return res
    },
    null
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#272b37]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
              <Wallet className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Yeni Gelir / Gider Hareketi
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer dark:hover:bg-[#222632]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {state?.error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-[#1a1d25]">
            <button
              type="button"
              onClick={() => {
                setType('expense')
                setCategory('software_tool')
              }}
              className={`rounded-lg py-2 text-xs font-bold cursor-pointer transition-all ${
                type === 'expense' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Gider Çıkışı (-)
            </button>
            <button
              type="button"
              onClick={() => {
                setType('income')
                setCategory('client_payment')
              }}
              className={`rounded-lg py-2 text-xs font-bold cursor-pointer transition-all ${
                type === 'income' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Gelir Girişi (+)
            </button>
          </div>
          <input type="hidden" name="type" value={type} />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kategori
              </label>
              <select
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                {(Object.entries(TRANSACTION_CATEGORY_LABELS) as [TransactionCategory, string][]).map(
                  ([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                İlgili Marka (Opsiyonel)
              </label>
              <select
                name="brand_id"
                defaultValue=""
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                <option value="">Genel Ajans Hareketi</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Toplam Tutar ({currencySymbol})
              </label>
              <input
                type="number"
                name="amount"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="3600"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                İçindeki KDV
              </label>
              <select
                name="tax_rate"
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                <option value={20}>%20 KDV Dahil</option>
                <option value={10}>%10 KDV Dahil</option>
                <option value={1}>%1 KDV Dahil</option>
                <option value={0}>%0 / Fişsiz</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tarih
              </label>
              <input
                type="date"
                name="transaction_date"
                required
                defaultValue={getLocalDateString()}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          {includedVat > 0 && (
            <p className="text-[11px] text-indigo-600 dark:text-indigo-400">
              KDV Mahsup Payı: <strong>{fmt(includedVat)}</strong> otomatik ayrıştırılacak.
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ödeme Kanalı
              </label>
              <select
                name="payment_method"
                defaultValue="bank_transfer"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                {(Object.entries(PAYMENT_METHOD_LABELS) as [PaymentMethod, string][]).map(
                  ([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="flex items-end pb-1.5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Aylık Tekrarlayan Sabit Gider</span>
              </label>
              <input type="hidden" name="is_recurring" value={isRecurring ? 'true' : 'false'} />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Açıklama
            </label>
            <input
              type="text"
              name="description"
              placeholder="Örn: Adobe Creative Cloud Ekip Lisansı / Ofis Kirası"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-[#272b37]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-[#272b37] dark:text-slate-300"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              <span>Kaydet</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ============================================================================
// 4. VERGİ & SGK TAHAKKUK EKLEME MODALI
// ============================================================================

interface CreateTaxModalProps {
  isOpen: boolean
  currency: CurrencyCode
  defaultPeriodLabel: string
  onClose: () => void
  onSuccess: (msg: string) => void
}

export function CreateTaxModal(props: CreateTaxModalProps) {
  if (!props.isOpen) return null
  return (
    <CreateTaxModalContent
      key={props.defaultPeriodLabel}
      currency={props.currency}
      defaultPeriodLabel={props.defaultPeriodLabel}
      onClose={props.onClose}
      onSuccess={props.onSuccess}
    />
  )
}

function CreateTaxModalContent({
  currency,
  defaultPeriodLabel,
  onClose,
  onSuccess,
}: Omit<CreateTaxModalProps, 'isOpen'>) {
  const currencySymbol = getCurrencySymbol(currency)
  const [defaultDue] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    return getLocalDateString(d)
  })
  const [state, formAction, isPending] = useActionState(
    async (prev: { success?: boolean; error?: string } | null, formData: FormData) => {
      const res = await createTaxRecordAction(prev, formData)
      if (res.success) {
        onSuccess('Vergi / SGK tahakkuk kaydı eklendi.')
        onClose()
      }
      return res
    },
    null
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#272b37]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
              <Landmark className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Vergi & SGK Tahakkuku Ekle
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer dark:hover:bg-[#222632]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {state?.error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Vergi / Prim Türü
              </label>
              <select
                name="tax_type"
                defaultValue="kdv"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                {(Object.entries(TAX_TYPE_LABELS) as [TaxRecordType, string][]).map(
                  ([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Vergilendirme Dönemi <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="period_label"
                required
                defaultValue={defaultPeriodLabel}
                placeholder="Kasım 2026 veya 2026 Q4"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tutar ({currencySymbol}) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                name="amount"
                min="0.01"
                step="0.01"
                required
                placeholder="14500"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Son Ödeme Tarihi
              </label>
              <input
                type="date"
                name="due_date"
                required
                defaultValue={defaultDue}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Durum
              </label>
              <select
                name="status"
                defaultValue="pending"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                <option value="pending">Ödeme Bekliyor</option>
                <option value="paid">Ödendi</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tahakkuk / Barkod No
              </label>
              <input
                type="text"
                name="reference_no"
                placeholder="Opsiyonel GİB / SGK tahakkuk no"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Not
              </label>
              <input
                type="text"
                name="notes"
                placeholder="Opsiyonel açıklama..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-[#272b37]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-[#272b37] dark:text-slate-300"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              <span>Tahakkuku Kaydet</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ============================================================================
// 5. PERSONEL BORDRO KALEMİ DÜZENLEME MODALI
// ============================================================================

interface EditPayrollModalProps {
  record: PayrollRecordDTO | null
  currency: CurrencyCode
  onClose: () => void
  onSuccess: (msg: string) => void
}

export function EditPayrollModal({
  record,
  currency,
  onClose,
  onSuccess,
}: EditPayrollModalProps) {
  if (!record) return null
  return (
    <EditPayrollModalContent
      key={record.id}
      record={record}
      currency={currency}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  )
}

function EditPayrollModalContent({
  record,
  currency,
  onClose,
  onSuccess,
}: {
  record: PayrollRecordDTO
  currency: CurrencyCode
  onClose: () => void
  onSuccess: (msg: string) => void
}) {
  const fmt = (n: number) => formatTRY(n, currency)
  const currencySymbol = getCurrencySymbol(currency)
  const [baseSalary, setBaseSalary] = useState(String(record.baseSalary))
  const [bonus, setBonus] = useState(String(record.bonusAmount))
  const [deduction, setDeduction] = useState(String(record.deductionAmount))
  const [employerSgk, setEmployerSgk] = useState(String(record.employerTaxSgk))
  const [note, setNote] = useState(record.note ?? '')

  const numBase = Number(baseSalary) || 0
  const numBonus = Number(bonus) || 0
  const numDeduction = Number(deduction) || 0
  const numSgk = Number(employerSgk) || 0
  const netPayable = Math.max(0, Math.round((numBase + numBonus - numDeduction) * 100) / 100)

  const [state, formAction, isPending] = useActionState(
    async (prev: { success?: boolean; error?: string } | null, formData: FormData) => {
      const res = await updatePayrollItemAction(prev, formData)
      if (res.success) {
        onSuccess(`${record.employeeName} bordro detayları güncellendi.`)
        onClose()
      }
      return res
    },
    null
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#272b37]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
              <Users className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Bordro Düzenle — {record.employeeName} ({MONTH_NAMES_TR[record.periodMonth - 1]} {record.periodYear})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer dark:hover:bg-[#222632]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {state?.error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-3.5">
          <input type="hidden" name="payroll_id" value={record.id} />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Baz Maaş ({currencySymbol})
              </label>
              <input
                type="number"
                name="base_salary"
                min="0"
                step="0.01"
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Prim / Mesai (+)
              </label>
              <input
                type="number"
                name="bonus_amount"
                min="0"
                step="0.01"
                value={bonus}
                onChange={(e) => setBonus(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-rose-700 dark:text-rose-400">
                Avans / Kesinti (-)
              </label>
              <input
                type="number"
                name="deduction_amount"
                min="0"
                step="0.01"
                value={deduction}
                onChange={(e) => setDeduction(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  İşveren SGK/Vergi
                </label>
                <button
                  type="button"
                  onClick={() => setEmployerSgk(String(Math.round(numBase * 0.225)))}
                  title="Baz maaşın yaklaşık %22.5 SGK işveren payını hesapla"
                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                >
                  <Calculator className="h-2.5 w-2.5" />
                  <span>%22.5</span>
                </button>
              </div>
              <input
                type="number"
                name="employer_tax_sgk"
                min="0"
                step="0.01"
                value={employerSgk}
                onChange={(e) => setEmployerSgk(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-xs space-y-1 dark:border-indigo-900/40 dark:bg-indigo-950/30">
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">Çalışana Net Ödenecek:</span>
              <strong className="text-indigo-700 dark:text-indigo-300 tabular-nums">
                {fmt(netPayable)}
              </strong>
            </div>
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Toplam Ajans Maliyeti (Net + SGK):</span>
              <span className="font-bold tabular-nums">{fmt(netPayable + numSgk)}</span>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Ödeme Kanalı
            </label>
            <select
              name="payment_method"
              defaultValue={record.paymentMethod}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            >
              {(Object.entries(PAYMENT_METHOD_LABELS) as [PaymentMethod, string][]).map(
                ([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Bordro Notu
            </label>
            <input
              type="text"
              name="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Örn: Proje teslim primi eklendi"
              className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-[#272b37]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-[#272b37] dark:text-slate-300"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              <span>Güncelle</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
