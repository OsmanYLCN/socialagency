'use client'

import { useState, useTransition } from 'react'
import {
  Search,
  Plus,
  Sparkles,
  Printer,
  Trash2,
  CheckCircle2,
  RotateCcw,
  Loader2,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
} from 'lucide-react'
import {
  formatTRY,
  MONTH_NAMES_TR,
  type InvoiceDTO,
  type InvoiceStatus,
} from '../types'
import {
  toggleInvoicePaidAction,
  deleteInvoiceAction,
  generateMonthlyClientInvoicesAction,
} from '@/app/actions/finance'
import { formatDateWithSettings } from '@/lib/settings'

interface FinanceInvoicesTabProps {
  invoices: InvoiceDTO[]
  selectedYear: number
  selectedMonth: number
  onOpenCreateInvoice: (defaultDirection?: 'outgoing' | 'incoming') => void
  onOpenPrintInvoice: (invoice: InvoiceDTO) => void
  onFeedback: (msg: string, isError?: boolean) => void
}

const STATUS_BADGES: Record<InvoiceStatus, { label: string; cls: string }> = {
  paid: {
    label: 'Ödendi / Tahsil Edildi',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/50',
  },
  pending: {
    label: 'Vadesi Bekliyor',
    cls: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/50',
  },
  overdue: {
    label: 'Vadesi Geçti',
    cls: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/50',
  },
  draft: {
    label: 'Taslak',
    cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#222632] dark:text-slate-300 dark:border-[#343a4a]',
  },
  cancelled: {
    label: 'İptal',
    cls: 'bg-slate-100 text-slate-400 border-slate-200 line-through dark:bg-[#1a1d25] dark:text-slate-500 dark:border-[#272b37]',
  },
}

export function FinanceInvoicesTab({
  invoices,
  selectedYear,
  selectedMonth,
  onOpenCreateInvoice,
  onOpenPrintInvoice,
  onFeedback,
}: FinanceInvoicesTabProps) {
  const [directionFilter, setDirectionFilter] = useState<'all' | 'outgoing' | 'incoming'>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [isGenerating, startGenerateTransition] = useTransition()
  const [, startItemTransition] = useTransition()

  const filtered = invoices.filter((inv) => {
    if (directionFilter !== 'all' && inv.direction !== directionFilter) return false
    if (statusFilter !== 'all' && inv.effectiveStatus !== statusFilter) return false
    if (search.trim()) {
      const q = search.trim().toLocaleLowerCase('tr-TR')
      const match =
        inv.invoiceNumber.toLocaleLowerCase('tr-TR').includes(q) ||
        inv.counterpartyName.toLocaleLowerCase('tr-TR').includes(q) ||
        inv.title.toLocaleLowerCase('tr-TR').includes(q) ||
        (inv.brandName ?? '').toLocaleLowerCase('tr-TR').includes(q)
      if (!match) return false
    }
    return true
  })

  const outgoingTotal = filtered
    .filter((i) => i.direction === 'outgoing' && i.status !== 'cancelled')
    .reduce((s, i) => s + i.totalAmount, 0)
  const outgoingCollected = filtered
    .filter((i) => i.direction === 'outgoing' && i.effectiveStatus === 'paid')
    .reduce((s, i) => s + i.totalAmount, 0)
  const incomingTotal = filtered
    .filter((i) => i.direction === 'incoming' && i.status !== 'cancelled')
    .reduce((s, i) => s + i.totalAmount, 0)

  const handleGenerateMonthly = () => {
    startGenerateTransition(async () => {
      const res = await generateMonthlyClientInvoicesAction(selectedYear, selectedMonth, 20)
      if (res.error) {
        onFeedback(res.error, true)
      } else {
        onFeedback(
          `${MONTH_NAMES_TR[selectedMonth - 1]} ${selectedYear} için ${res.createdCount ?? 0} müşteri sözleşme faturası üretildi${
            res.skippedCount ? ` (${res.skippedCount} marka zaten faturalanmıştı)` : ''
          }.`
        )
      }
    })
  }

  const handleTogglePaid = (inv: InvoiceDTO) => {
    const nextPaid = inv.effectiveStatus !== 'paid'
    setBusyId(inv.id)
    startItemTransition(async () => {
      const res = await toggleInvoicePaidAction(inv.id, nextPaid)
      setBusyId(null)
      if (res.error) {
        onFeedback(res.error, true)
      } else {
        onFeedback(
          nextPaid
            ? `Fatura #${inv.invoiceNumber} ödendi olarak işaretlendi ve nakit akışına işlendi.`
            : `Fatura #${inv.invoiceNumber} tekrar bekleyen duruma alındı.`
        )
      }
    })
  }

  const handleDelete = (inv: InvoiceDTO) => {
    if (!window.confirm(`#${inv.invoiceNumber} numaralı faturayı silmek istediğinize emin misiniz?`)) {
      return
    }
    setBusyId(inv.id)
    startItemTransition(async () => {
      const res = await deleteInvoiceAction(inv.id)
      setBusyId(null)
      if (res.error) onFeedback(res.error, true)
      else onFeedback(`Fatura #${inv.invoiceNumber} silindi.`)
    })
  }

  return (
    <div className="space-y-5">
      {/* Üst Akıllı Otomasyon & Özet Barı */}
      <div className="flex flex-col gap-4 rounded-2xl border border-indigo-200/70 bg-indigo-50/40 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-indigo-900/40 dark:bg-indigo-950/20">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Aylık Sözleşme Faturalarını Otomatik Üret ({MONTH_NAMES_TR[selectedMonth - 1]} {selectedYear})
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Aktif müşterilerinizin aylık sözleşme ücretlerinden (`monthly_fee` + %20 KDV) bu dönemin satış faturalarını tek tıkla oluşturur.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateMonthly}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span> Sözleşme Faturalarını Üret</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenCreateInvoice('outgoing')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-100 dark:hover:bg-[#222632]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Manuel Fatura Ekle</span>
          </button>
        </div>
      </div>

      {/* Mini Özet Şeridi */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 dark:border-[#272b37] dark:bg-[#16181f]">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Kesilen Satış Faturaları Toplamı
          </span>
          <p className="mt-0.5 text-lg font-black text-slate-900 tabular-nums dark:text-slate-100">
            {formatTRY(outgoingTotal)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 dark:border-[#272b37] dark:bg-[#16181f]">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Tahsil Edilen Satış Faturaları
          </span>
          <p className="mt-0.5 text-lg font-black text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatTRY(outgoingCollected)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 dark:border-[#272b37] dark:bg-[#16181f]">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Gelen Alış / Gider Faturaları
          </span>
          <p className="mt-0.5 text-lg font-black text-rose-600 tabular-nums dark:text-rose-400">
            {formatTRY(incomingTotal)}
          </p>
        </div>
      </div>

      {/* Filtre Çubuğu */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Fatura no, müşteri unvanı, marka veya açıklamada ara..."
            className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value as 'all' | 'outgoing' | 'incoming')}
            className="h-9.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500 cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200"
          >
            <option value="all">Tüm Faturalar (Giden + Gelen)</option>
            <option value="outgoing">Giden (Müşteri Satış Faturası)</option>
            <option value="incoming">Gelen (Tedarikçi / Gider Faturası)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500 cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200"
          >
            <option value="all">Tüm Durumlar</option>
            <option value="paid">Ödendi / Tahsil Edildi</option>
            <option value="pending">Vadesi Bekliyor</option>
            <option value="overdue">Vadesi Geçti</option>
            <option value="draft">Taslak</option>
          </select>
        </div>
      </div>

      {/* Fatura Tablosu */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden dark:border-[#272b37] dark:bg-[#16181f]">
        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Receipt className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600 mb-2.5" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Seçili kriterlerde fatura kaydı bulunmuyor
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              Yukarıdaki butonla ayın sözleşme faturalarını otomatik üretebilir veya manuel fatura ekleyebilirsiniz.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#1a1d25]">
                  <th className="px-4 py-3">Fatura No & Tür</th>
                  <th className="px-4 py-3">Muhatap / Hizmet</th>
                  <th className="px-4 py-3">Tarih / Vade</th>
                  <th className="px-4 py-3 text-right">Net + KDV</th>
                  <th className="px-4 py-3 text-right">Genel Toplam</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]/60">
                {filtered.map((inv) => {
                  const badge = STATUS_BADGES[inv.effectiveStatus] ?? STATUS_BADGES.pending
                  const isPaid = inv.effectiveStatus === 'paid'
                  const isBusy = busyId === inv.id

                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]/60 transition-colors"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              inv.direction === 'outgoing'
                                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                                : 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
                            }`}
                            title={
                              inv.direction === 'outgoing'
                                ? 'Giden Satış Faturası'
                                : 'Gelen Gider Faturası'
                            }
                          >
                            {inv.direction === 'outgoing' ? (
                              <ArrowUpRight className="h-4 w-4" />
                            ) : (
                              <ArrowDownLeft className="h-4 w-4" />
                            )}
                          </span>
                          <div>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100 block">
                              {inv.invoiceNumber}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-400">
                              {inv.direction === 'outgoing' ? 'Satış Faturası' : 'Alış / Gider'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 max-w-[260px]">
                        <p className="font-bold text-slate-900 truncate dark:text-slate-100">
                          {inv.counterpartyName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate dark:text-slate-400">
                          {inv.title}
                        </p>
                        {inv.counterpartyTaxId && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            VKN: {inv.counterpartyTaxId}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                        <span className="block text-slate-700 dark:text-slate-300">
                          {formatDateWithSettings(inv.issueDate)}
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          Vade: {formatDateWithSettings(inv.dueDate)}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                        <span className="block text-slate-700 dark:text-slate-300">
                          {formatTRY(inv.subtotal)}
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          +%{inv.taxRate} KDV ({formatTRY(inv.taxAmount)})
                          {inv.withholdingAmount > 0
                            ? ` • -${formatTRY(inv.withholdingAmount)} Stopaj`
                            : ''}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-black tabular-nums text-slate-900 dark:text-slate-100">
                        {formatTRY(inv.totalAmount)}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTogglePaid(inv)}
                            title={
                              isPaid
                                ? 'Tahsilatı Geri Al (Bekliyor Yap)'
                                : 'Tahsil Edildi / Ödendi Olarak İşaretle'
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                              isPaid
                                ? 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#222632] dark:text-slate-300'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : isPaid ? (
                              <RotateCcw className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            <span>{isPaid ? 'Geri Al' : inv.direction === 'outgoing' ? 'Tahsil Et' : 'Öde'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenPrintInvoice(inv)}
                            title="Fatura Özeti Görüntüle / Yazdır (PDF)"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 transition-colors cursor-pointer dark:text-slate-400 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-400"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(inv)}
                            title="Faturayı Sil"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
