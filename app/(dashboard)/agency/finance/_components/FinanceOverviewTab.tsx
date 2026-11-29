'use client'

import {
  TrendingUp,
  TrendingDown,
  Wallet,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Receipt,
  CheckCircle2,
  Landmark,
} from 'lucide-react'
import {
  formatCompactTRY,
  formatTRY,
  MONTH_NAMES_TR,
  TAX_TYPE_LABELS,
  TRANSACTION_CATEGORY_LABELS,
  type FinanceTransactionDTO,
  type InvoiceDTO,
  type PayrollRecordDTO,
  type TaxRecordDTO,
  type TransactionCategory,
} from '../types'
import { formatDateWithSettings } from '@/lib/settings'

interface FinanceOverviewTabProps {
  periodLabel: string
  allTransactions: FinanceTransactionDTO[]
  periodTransactions: FinanceTransactionDTO[]
  periodInvoices: InvoiceDTO[]
  allInvoices: InvoiceDTO[]
  periodPayrolls: PayrollRecordDTO[]
  allTaxRecords: TaxRecordDTO[]
  contractMRR: number
  fixedPayrollBase: number
  onNavigateTab: (tab: 'invoices' | 'payroll' | 'expenses_taxes' | 'profitability') => void
}

export function FinanceOverviewTab({
  periodLabel,
  allTransactions,
  periodTransactions,
  periodInvoices,
  allInvoices,
  periodPayrolls,
  allTaxRecords,
  contractMRR,
  fixedPayrollBase,
  onNavigateTab,
}: FinanceOverviewTabProps) {
  const completedTx = periodTransactions.filter((t) => t.status === 'completed')

  const collectedIncome = completedTx
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0)

  const realizedExpense = completedTx
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0)

  const netCashProfit = collectedIncome - realizedExpense
  const profitMarginPct =
    collectedIncome > 0 ? Math.round((netCashProfit / collectedIncome) * 100) : 0

  // Bekleyen alacaklar (müşteriye kesilmiş ama tahsil edilmemiş faturalar)
  const pendingReceivables = periodInvoices
    .filter(
      (i) =>
        i.direction === 'outgoing' &&
        (i.effectiveStatus === 'pending' || i.effectiveStatus === 'overdue')
    )
    .reduce((sum, i) => sum + i.totalAmount, 0)

  const overdueReceivables = allInvoices
    .filter((i) => i.direction === 'outgoing' && i.effectiveStatus === 'overdue')
    .reduce((sum, i) => sum + i.totalAmount, 0)

  const pendingPayrollSum = periodPayrolls
    .filter((p) => p.status === 'pending')
    .reduce((sum, p) => sum + p.netPayable + p.employerTaxSgk, 0)

  const pendingTaxSum = allTaxRecords
    .filter((tx) => tx.effectiveStatus === 'pending' || tx.effectiveStatus === 'overdue')
    .reduce((sum, tx) => sum + tx.amount, 0)

  // Son 6 aylık gelir / gider karşılaştırması
  const now = new Date()
  const sixMonthSeries = Array.from({ length: 6 }, (_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1)
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const monthTx = allTransactions.filter(
      (t) => t.status === 'completed' && t.transactionDate.startsWith(ym)
    )
    const inc = monthTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0)
    const exp = monthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0)

    return {
      key: ym,
      label: `${MONTH_NAMES_TR[d.getMonth()].slice(0, 3)} '${String(d.getFullYear()).slice(2)}`,
      income: inc,
      expense: exp,
      net: inc - exp,
    }
  })

  const maxBarVal = Math.max(
    1,
    ...sixMonthSeries.flatMap((m) => [m.income, m.expense])
  )

  // Kategori bazlı gider dağılımı
  const expenseByCategory = new Map<TransactionCategory, number>()
  completedTx
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      expenseByCategory.set(t.category, (expenseByCategory.get(t.category) ?? 0) + t.amount)
    })

  const categoryBreakdown = Array.from(expenseByCategory.entries())
    .map(([category, amount]) => ({
      category,
      label: TRANSACTION_CATEGORY_LABELS[category] ?? category,
      amount,
      pct: realizedExpense > 0 ? Math.round((amount / realizedExpense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount)

  // Yaklaşan ve vadesi geçmiş uyarı öğeleri (önümüzdeki 10 gün + gecikenler)
  const in10Days = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10)

  const urgentInvoices = allInvoices
    .filter(
      (i) =>
        (i.effectiveStatus === 'overdue' ||
          (i.effectiveStatus === 'pending' && i.dueDate <= in10Days)) &&
        i.status !== 'cancelled'
    )
    .slice(0, 5)

  const urgentTaxes = allTaxRecords
    .filter(
      (t) =>
        t.effectiveStatus === 'overdue' ||
        (t.effectiveStatus === 'pending' && t.dueDate <= in10Days)
    )
    .slice(0, 4)

  return (
    <div className="space-y-6">
      {/* 1. 4'lü Ana Finansal KPI Kartları */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Kart 1: Tahsil Edilen Gelir */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Tahsil Edilen Gelir ({periodLabel})
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <TrendingUp className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl font-black text-slate-900 tabular-nums dark:text-slate-100">
            {formatTRY(collectedIncome)}
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Aylık Sözleşme Bazı: {formatCompactTRY(contractMRR)}</span>
            {pendingReceivables > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('invoices')}
                className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
              >
                +{formatCompactTRY(pendingReceivables)} alacak
              </button>
            )}
          </div>
        </div>

        {/* Kart 2: Gerçekleşen Nakit Gideri */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Toplam Gider Çıkışı ({periodLabel})
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <TrendingDown className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl font-black text-slate-900 tabular-nums dark:text-slate-100">
            {formatTRY(realizedExpense)}
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Sabit Maaş Yükü: {formatCompactTRY(fixedPayrollBase)}</span>
            {pendingPayrollSum > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('payroll')}
                className="font-semibold text-rose-600 hover:underline dark:text-rose-400 cursor-pointer"
              >
                {formatCompactTRY(pendingPayrollSum)} bekliyor
              </button>
            )}
          </div>
        </div>

        {/* Kart 3: Net Kâr & Marj */}
        <div
          className={`rounded-2xl border p-5 shadow-xs ${
            netCashProfit >= 0
              ? 'border-emerald-200/80 bg-emerald-50/30 dark:border-emerald-900/50 dark:bg-emerald-950/20'
              : 'border-rose-200/80 bg-rose-50/30 dark:border-rose-900/50 dark:bg-rose-950/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Net Nakit Kârı
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                netCashProfit >= 0
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
              }`}
            >
              %{profitMarginPct} Marj
            </span>
          </div>
          <p
            className={`mt-2.5 text-2xl font-black tabular-nums ${
              netCashProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-rose-700 dark:text-rose-300'
            }`}
          >
            {netCashProfit >= 0 ? '+' : ''}
            {formatTRY(netCashProfit)}
          </p>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Tahsil Edilen Gelir − Ödenen Tüm Giderler
          </p>
        </div>

        {/* Kart 4: Bekleyen Vergi & Gecikmiş Tahsilat */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Açık Vergi & Geciken Alacak
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl font-black text-slate-900 tabular-nums dark:text-slate-100">
            {formatTRY(overdueReceivables + pendingTaxSum)}
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Geciken Alacak: {formatCompactTRY(overdueReceivables)}</span>
            <button
              type="button"
              onClick={() => onNavigateTab('expenses_taxes')}
              className="font-semibold text-amber-600 hover:underline dark:text-amber-400 cursor-pointer"
            >
              Vergi: {formatCompactTRY(pendingTaxSum)}
            </button>
          </div>
        </div>
      </div>

      {/* 2. Orta Satır: 6 Aylık Nakit Akışı Grafiği + Kategori Bazlı Gider Dağılımı */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Sol 2 Kolon: 6 Aylık Gelir vs Gider Trendi */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 dark:border-[#272b37]">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                6 Aylık Nakit Akışı (Gelir vs Gider)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gerçekleşen aylık tahsilatlar ile personel, vergi ve operasyon giderlerinin karşılaştırması
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Gelir
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                Gider
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-6 gap-3 items-end h-52 pt-4">
            {sixMonthSeries.map((m) => {
              const incHeight = Math.max(4, Math.round((m.income / maxBarVal) * 150))
              const expHeight = Math.max(4, Math.round((m.expense / maxBarVal) * 150))
              return (
                <div key={m.key} className="flex flex-col items-center gap-2 group">
                  <div className="flex items-end justify-center gap-1.5 h-[155px] w-full">
                    <div
                      style={{ height: `${m.income > 0 ? incHeight : 4}px` }}
                      title={`${m.label} Gelir: ${formatTRY(m.income)}`}
                      className="w-3.5 sm:w-5 rounded-t-md bg-emerald-500/90 group-hover:bg-emerald-500 transition-all"
                    />
                    <div
                      style={{ height: `${m.expense > 0 ? expHeight : 4}px` }}
                      title={`${m.label} Gider: ${formatTRY(m.expense)}`}
                      className="w-3.5 sm:w-5 rounded-t-md bg-rose-500/85 group-hover:bg-rose-500 transition-all"
                    />
                  </div>
                  <div className="text-center">
                    <span className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      {m.label}
                    </span>
                    <span
                      className={`block text-[10px] font-semibold tabular-nums ${
                        m.net >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {m.net >= 0 ? '+' : ''}
                      {formatCompactTRY(m.net)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Sağ 1 Kolon: Gider Kalemleri Dağılımı */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="border-b border-slate-100 pb-4 dark:border-[#272b37]">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Gider Dağılımı ({periodLabel})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ödenen giderlerin kategorilere göre ağırlığı
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Wallet className="h-8 w-8 text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Bu dönemde ödenmiş gider kaydı yok
              </p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                Maaş, fatura veya gider eklediğinizde dağılım otomatik hesaplanır.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3.5">
              {categoryBreakdown.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate pr-2">
                      {item.label}
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums shrink-0 dark:text-slate-100">
                      {formatCompactTRY(item.amount)}{' '}
                      <span className="text-[10px] font-medium text-slate-400">
                        (%{item.pct})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#222632] overflow-hidden">
                    <div
                      style={{ width: `${Math.max(4, item.pct)}%` }}
                      className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Alt Satır: Yaklaşan Fatura & Vergi Vade Takip Masası */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Sol: Yaklaşan / Gecikmiş Faturalar */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-[#272b37]">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Yaklaşan & Gecikmiş Faturalar
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('invoices')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
            >
              <span>Tüm Faturalar</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {urgentInvoices.length === 0 ? (
            <div className="flex items-center gap-2.5 py-8 justify-center text-xs text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <span>Yakın vadeli veya gecikmiş açık fatura bulunmuyor.</span>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-[#272b37]/60">
              {urgentInvoices.map((inv) => (
                <div
                  key={inv.id}
                  onClick={() => onNavigateTab('invoices')}
                  className="flex items-center justify-between py-2.5 text-xs cursor-pointer hover:bg-slate-50/70 -mx-2 px-2 rounded-lg transition-colors dark:hover:bg-[#1a1d25]"
                >
                  <div className="min-w-0 pr-3">
                    <p className="font-bold text-slate-900 truncate dark:text-slate-100">
                      {inv.counterpartyName}{' '}
                      <span className="font-normal text-slate-400">#{inv.invoiceNumber}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Vade: {formatDateWithSettings(inv.dueDate)} •{' '}
                      {inv.direction === 'outgoing' ? 'Tahsilat Bekliyor' : 'Ödeme Bekliyor'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block font-black tabular-nums text-slate-900 dark:text-slate-100">
                      {formatTRY(inv.totalAmount)}
                    </span>
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        inv.effectiveStatus === 'overdue'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {inv.effectiveStatus === 'overdue' ? 'Vadesi Geçti' : 'Yaklaşıyor'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sağ: Yaklaşan Vergi & SGK Takvimi */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-[#272b37]">
            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Yaklaşan Vergi & SGK Yükümlülükleri
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('expenses_taxes')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
            >
              <span>Vergi Merkezi</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {urgentTaxes.length === 0 ? (
            <div className="flex items-center gap-2.5 py-8 justify-center text-xs text-slate-500 dark:text-slate-400">
              <Clock className="h-4 w-4 text-slate-400" />
              <span>Önümüzdeki 10 gün içinde vadesi gelen açık vergi kaydı yok.</span>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-[#272b37]/60">
              {urgentTaxes.map((tx) => (
                <div
                  key={tx.id}
                  onClick={() => onNavigateTab('expenses_taxes')}
                  className="flex items-center justify-between py-2.5 text-xs cursor-pointer hover:bg-slate-50/70 -mx-2 px-2 rounded-lg transition-colors dark:hover:bg-[#1a1d25]"
                >
                  <div className="min-w-0 pr-3">
                    <p className="font-bold text-slate-900 truncate dark:text-slate-100">
                      {TAX_TYPE_LABELS[tx.taxType]} — {tx.periodLabel}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Son Ödeme: {formatDateWithSettings(tx.dueDate)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block font-black tabular-nums text-rose-600 dark:text-rose-400">
                      {formatTRY(tx.amount)}
                    </span>
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        tx.effectiveStatus === 'overdue'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {tx.effectiveStatus === 'overdue' ? 'Gecikti' : 'Bekliyor'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
