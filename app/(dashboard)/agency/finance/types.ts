import { formatCompactMoney, formatMoney, type CurrencyCode } from '@/lib/currency'

export type InvoiceDirection = 'outgoing' | 'incoming'
export type InvoiceStatus = 'draft' | 'pending' | 'paid' | 'overdue' | 'cancelled'
export type PayrollStatus = 'pending' | 'paid'
export type TaxRecordType =
  | 'kdv'
  | 'muhtasar_stopaj'
  | 'sgk_prim'
  | 'gecici_vergi'
  | 'kurumlar_gelir'
  | 'damga_vergisi'
  | 'other'
export type TaxRecordStatus = 'pending' | 'paid' | 'overdue'
export type PaymentMethod = 'bank_transfer' | 'credit_card' | 'cash' | 'other'
export type TransactionType = 'income' | 'expense'
export type TransactionCategory =
  | 'salary'
  | 'client_payment'
  | 'software_tool'
  | 'office'
  | 'marketing_ads'
  | 'freelance_subcontractor'
  | 'tax_payment'
  | 'equipment'
  | 'other'

export interface AgencyBillingProfile {
  name: string
  contactEmail: string
  contactPhone: string
  address: string
  taxOffice: string
  taxId: string
  currency: CurrencyCode
}

export interface FinanceBrandOption {
  id: string
  name: string
  monthlyFee: number
  isActive: boolean
  billingTitle: string
  taxOffice: string
  taxId: string
}

export interface FinanceEmployeeOption {
  id: string
  fullName: string
  department: string
  title: string
  salary: number
  iban: string
  isActive: boolean
}

export interface InvoiceDTO {
  id: string
  brandId: string | null
  brandName: string | null
  direction: InvoiceDirection
  invoiceNumber: string
  title: string
  counterpartyName: string
  counterpartyTaxOffice: string | null
  counterpartyTaxId: string | null
  subtotal: number
  taxRate: number
  taxAmount: number
  withholdingAmount: number
  totalAmount: number
  status: InvoiceStatus
  effectiveStatus: InvoiceStatus
  issueDate: string
  dueDate: string
  paidAt: string | null
  paymentMethod: PaymentMethod
  billingPeriod: string | null
  notes: string | null
}

export interface PayrollRecordDTO {
  id: string
  employeeId: string
  employeeName: string
  department: string
  title: string
  iban: string
  periodYear: number
  periodMonth: number
  baseSalary: number
  bonusAmount: number
  deductionAmount: number
  employerTaxSgk: number
  netPayable: number
  status: PayrollStatus
  paidAt: string | null
  paymentMethod: PaymentMethod
  note: string | null
}

export interface TaxRecordDTO {
  id: string
  taxType: TaxRecordType
  periodLabel: string
  dueDate: string
  amount: number
  status: TaxRecordStatus
  effectiveStatus: TaxRecordStatus
  paidAt: string | null
  paymentMethod: PaymentMethod
  referenceNo: string | null
  notes: string | null
}

export interface FinanceTransactionDTO {
  id: string
  brandId: string | null
  brandName: string | null
  employeeId: string | null
  employeeName: string | null
  invoiceId: string | null
  payrollId: string | null
  taxRecordId: string | null
  type: TransactionType
  category: TransactionCategory
  status: 'completed' | 'pending'
  amount: number
  taxRate: number
  taxAmount: number
  paymentMethod: PaymentMethod
  isRecurring: boolean
  description: string | null
  transactionDate: string
}

export const TRANSACTION_CATEGORY_LABELS: Record<TransactionCategory, string> = {
  client_payment: 'Müşteri Tahsilatı & Hizmet Bedeli',
  salary: 'Personel Maaş & Bordro',
  software_tool: 'Yazılım & SaaS Abonelik',
  office: 'Ofis, Kira & Genel Gider',
  marketing_ads: 'Reklam & Medya Harcaması',
  freelance_subcontractor: 'Freelance & Dış Prodüksiyon',
  tax_payment: 'Vergi & SGK Ödemesi',
  equipment: 'Ekipman & Donanım',
  other: 'Diğer Gelir / Gider',
}

export const TAX_TYPE_LABELS: Record<TaxRecordType, string> = {
  kdv: 'KDV Beyannamesi',
  muhtasar_stopaj: 'Muhtasar & Stopaj',
  sgk_prim: 'SGK Prim Ödemesi',
  gecici_vergi: 'Geçici Vergi',
  kurumlar_gelir: 'Kurumlar / Gelir Vergisi',
  damga_vergisi: 'Damga Vergisi',
  other: 'Diğer Vergi & Harç',
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  bank_transfer: 'Banka Havale / EFT',
  credit_card: 'Kurumsal Kredi Kartı',
  cash: 'Nakit / Kasa',
  other: 'Diğer Ödeme Kanalı',
}

export const MONTH_NAMES_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
]

export function formatTRY(amount: number, currency: CurrencyCode = 'TRY'): string {
  return formatMoney(amount, currency)
}

export function formatCompactTRY(amount: number, currency: CurrencyCode = 'TRY'): string {
  return formatCompactMoney(amount, currency)
}
