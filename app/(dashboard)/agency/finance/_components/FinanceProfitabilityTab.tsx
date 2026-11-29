'use client'

import { Building2, TrendingUp, ShieldCheck, AlertCircle } from 'lucide-react'
import {
  formatCompactTRY,
  formatTRY,
  type FinanceBrandOption,
  type FinanceTransactionDTO,
  type InvoiceDTO,
} from '../types'

interface FinanceProfitabilityTabProps {
  periodLabel: string
  brands: FinanceBrandOption[]
  periodInvoices: InvoiceDTO[]
  periodTransactions: FinanceTransactionDTO[]
  fixedPayrollBase: number
}

export function FinanceProfitabilityTab({
  periodLabel,
  brands,
  periodInvoices,
  periodTransactions,
  fixedPayrollBase,
}: FinanceProfitabilityTabProps) {
  const brandRows = brands.map((brand) => {
    const brandOutInvoices = periodInvoices.filter(
      (i) => i.brandId === brand.id && i.direction === 'outgoing' && i.status !== 'cancelled'
    )
    const invoicedTotal = brandOutInvoices.reduce((s, i) => s + i.totalAmount, 0)

    const brandIncomeTx = periodTransactions.filter(
      (t) => t.brandId === brand.id && t.type === 'income' && t.status === 'completed'
    )
    const collectedTotal = brandIncomeTx.reduce((s, t) => s + t.amount, 0)

    const pendingBalance = brandOutInvoices
      .filter((i) => i.effectiveStatus === 'pending' || i.effectiveStatus === 'overdue')
      .reduce((s, i) => s + i.totalAmount, 0)

    const directExpenses = periodTransactions
      .filter((t) => t.brandId === brand.id && t.type === 'expense' && t.status === 'completed')
      .reduce((s, t) => s + t.amount, 0)

    const netContribution = collectedTotal - directExpenses
    const collectionRate =
      invoicedTotal > 0
        ? Math.min(100, Math.round((collectedTotal / invoicedTotal) * 100))
        : collectedTotal > 0
        ? 100
        : 0

    return {
      ...brand,
      invoicedTotal,
      collectedTotal,
      pendingBalance,
      directExpenses,
      netContribution,
      collectionRate,
    }
  })

  brandRows.sort((a, b) => b.netContribution - a.netContribution || b.monthlyFee - a.monthlyFee)

  const totalMRR = brands
    .filter((b) => b.isActive)
    .reduce((s, b) => s + b.monthlyFee, 0)

  const recurringFixedExpenses = periodTransactions
    .filter((t) => t.type === 'expense' && t.isRecurring && !t.payrollId)
    .reduce((s, t) => s + t.amount, 0)

  const totalFixedBurn = fixedPayrollBase + recurringFixedExpenses
  const coveragePct =
    totalFixedBurn > 0 ? Math.round((totalMRR / totalFixedBurn) * 100) : 100

  return (
    <div className="space-y-6">
      {/* Üst Başabaş (Break-Even) & Sabit Maliyet Karşılama Analizi */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Ajans Sabit Gider Karşılama Oranı (MRR vs Sabit Yük)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Aktif müşteri sözleşme gelirlerinizin ({formatCompactTRY(totalMRR)} KDV hariç) sabit maaş ve abonelik yükünüzü ({formatCompactTRY(totalFixedBurn)}) karşılama gücü
              </p>
            </div>
            <span
              className={`rounded-xl px-3 py-1 text-xs font-black tabular-nums shrink-0 ${
                coveragePct >= 120
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : coveragePct >= 100
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
              }`}
            >
              %{coveragePct} Karşılama
            </span>
          </div>

          <div className="mt-4 h-3 w-full rounded-full bg-slate-100 overflow-hidden dark:bg-[#222632]">
            <div
              style={{ width: `${Math.min(100, Math.max(5, coveragePct))}%` }}
              className={`h-full rounded-full transition-all ${
                coveragePct >= 120
                  ? 'bg-emerald-500'
                  : coveragePct >= 100
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              {coveragePct >= 100 ? (
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-500" />
              )}
              {coveragePct >= 100
                ? 'Sözleşmeli aylık gelirleriniz tüm sabit bordro ve abonelik giderlerinizi karşılıyor.'
                : 'Sabit giderleriniz sözleşmeli MRR tutarının üzerinde; yeni müşteri veya ek proje geliri önerilir.'}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Ortalama Müşteri Sözleşme Değeri
            </span>
            <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="my-2 text-2xl font-black text-slate-900 tabular-nums dark:text-slate-100">
            {formatTRY(
              brands.filter((b) => b.isActive).length > 0
                ? totalMRR / brands.filter((b) => b.isActive).length
                : 0
            )}
          </p>
          <span className="text-[11px] text-slate-400">
            {brands.filter((b) => b.isActive).length} aktif marka üzerinden aylık ortalama (KDV hariç)
          </span>
        </div>
      </div>

      {/* Müşteri & Marka Bazlı Kârlılık Tablosu */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="border-b border-slate-100 p-5 dark:border-[#272b37]">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Müşteri & Marka Bazlı Gelir, Tahsilat ve Net Katkı ({periodLabel})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Her markanın sözleşme bedeli, bu dönem faturalanan/tahsil edilen tutarı, bekleyen bakiyesi ve markaya özel giderler sonrası net katkısı
          </p>
        </div>

        {brandRows.length === 0 ? (
          <div className="py-14 text-center">
            <Building2 className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600 mb-2" />
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Henüz kayıtlı müşteri markası bulunmuyor
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#1a1d25]">
                  <th className="px-4 py-3">Müşteri / Marka</th>
                  <th className="px-4 py-3 text-right">Aylık Sözleşme</th>
                  <th className="px-4 py-3 text-right">Faturalanan</th>
                  <th className="px-4 py-3 text-right">Tahsil Edilen</th>
                  <th className="px-4 py-3 text-right">Açık Bakiye</th>
                  <th className="px-4 py-3 text-right">Marka Gideri</th>
                  <th className="px-4 py-3 text-right">Net Katkı</th>
                  <th className="px-4 py-3">Tahsilat %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]/60">
                {brandRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]/60">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {row.name}
                        </span>
                        {!row.isActive && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-[#222632]">
                            Pasif
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 block truncate max-w-[200px]">
                        {row.billingTitle}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                      {formatTRY(row.monthlyFee)}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                      {formatTRY(row.invoicedTotal)}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                      {formatTRY(row.collectedTotal)}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                      {row.pendingBalance > 0 ? (
                        <span className="font-bold text-amber-600 dark:text-amber-400">
                          {formatTRY(row.pendingBalance)}
                        </span>
                      ) : (
                        <span className="text-slate-400">0,00 ₺</span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-rose-600 dark:text-rose-400">
                      {row.directExpenses > 0 ? `-${formatTRY(row.directExpenses)}` : '-'}
                    </td>

                    <td
                      className={`px-4 py-3.5 text-right whitespace-nowrap font-black tabular-nums ${
                        row.netContribution >= 0
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatTRY(row.netContribution)}
                    </td>

                    <td className="px-4 py-3.5 w-32">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden dark:bg-[#222632]">
                          <div
                            style={{ width: `${row.collectionRate}%` }}
                            className="h-full rounded-full bg-emerald-500"
                          />
                        </div>
                        <span className="text-[11px] font-bold tabular-nums text-slate-600 dark:text-slate-300">
                          %{row.collectionRate}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
