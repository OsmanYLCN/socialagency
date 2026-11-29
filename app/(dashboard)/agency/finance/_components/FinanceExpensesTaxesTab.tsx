'use client'

import { useState, useTransition } from 'react'
import {
  Landmark,
  Plus,
  Trash2,
  CheckCircle2,
  RotateCcw,
  Loader2,
  Repeat,
  Search,
  Wallet,
} from 'lucide-react'
import {
  formatTRY,
  PAYMENT_METHOD_LABELS,
  TAX_TYPE_LABELS,
  TRANSACTION_CATEGORY_LABELS,
  type FinanceTransactionDTO,
  type InvoiceDTO,
  type TaxRecordDTO,
  type TransactionCategory,
} from '../types'
import {
  toggleTaxPaidAction,
  deleteTaxRecordAction,
  deleteFinanceTransactionAction,
} from '@/app/actions/finance'
import { formatDateWithSettings } from '@/lib/settings'

interface FinanceExpensesTaxesTabProps {
  periodLabel: string
  periodInvoices: InvoiceDTO[]
  periodTransactions: FinanceTransactionDTO[]
  taxRecords: TaxRecordDTO[]
  onOpenCreateTax: () => void
  onOpenCreateTransaction: (defaultType?: 'expense' | 'income') => void
  onFeedback: (msg: string, isError?: boolean) => void
}

export function FinanceExpensesTaxesTab({
  periodLabel,
  periodInvoices,
  periodTransactions,
  taxRecords,
  onOpenCreateTax,
  onOpenCreateTransaction,
  onFeedback,
}: FinanceExpensesTaxesTabProps) {
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'expense' | 'income'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  // Canlı KDV Mahsup Hesabı (Seçili Dönem)
  // 1) Hesaplanan KDV: Dönemdeki iptal edilmemiş giden faturaların KDV toplamı + faturasız KDV'li gelir hareketleri
  const invoiceOutputVat = periodInvoices
    .filter((i) => i.direction === 'outgoing' && i.status !== 'cancelled')
    .reduce((s, i) => s + i.taxAmount, 0)
  const manualOutputVat = periodTransactions
    .filter((t) => t.type === 'income' && !t.invoiceId && t.taxAmount > 0)
    .reduce((s, t) => s + t.taxAmount, 0)
  const totalOutputVat = invoiceOutputVat + manualOutputVat

  // 2) İndirilecek KDV: Dönemdeki iptal edilmemiş gelen faturaların KDV toplamı + faturasız KDV'li gider fişleri
  const invoiceInputVat = periodInvoices
    .filter((i) => i.direction === 'incoming' && i.status !== 'cancelled')
    .reduce((s, i) => s + i.taxAmount, 0)
  const manualInputVat = periodTransactions
    .filter((t) => t.type === 'expense' && !t.invoiceId && t.taxAmount > 0)
    .reduce((s, t) => s + t.taxAmount, 0)
  const totalInputVat = invoiceInputVat + manualInputVat

  const netVatPosition = totalOutputVat - totalInputVat

  const filteredTransactions = periodTransactions.filter((tr) => {
    if (txTypeFilter !== 'all' && tr.type !== txTypeFilter) return false
    if (categoryFilter !== 'all' && tr.category !== categoryFilter) return false
    if (search.trim()) {
      const q = search.trim().toLocaleLowerCase('tr-TR')
      const descMatch = (tr.description ?? '').toLocaleLowerCase('tr-TR').includes(q)
      const brandMatch = (tr.brandName ?? '').toLocaleLowerCase('tr-TR').includes(q)
      const catMatch = (TRANSACTION_CATEGORY_LABELS[tr.category] ?? '')
        .toLocaleLowerCase('tr-TR')
        .includes(q)
      if (!descMatch && !brandMatch && !catMatch) return false
    }
    return true
  })

  const handleToggleTax = (rec: TaxRecordDTO) => {
    const nextPaid = rec.effectiveStatus !== 'paid'
    setBusyId(rec.id)
    startTransition(async () => {
      const res = await toggleTaxPaidAction(rec.id, nextPaid)
      setBusyId(null)
      if (res.error) onFeedback(res.error, true)
      else {
        onFeedback(
          nextPaid
            ? `${TAX_TYPE_LABELS[rec.taxType]} (${rec.periodLabel}) ödendi olarak işaretlendi.`
            : `${TAX_TYPE_LABELS[rec.taxType]} tekrar bekleyen duruma alındı.`
        )
      }
    })
  }

  const handleDeleteTax = (rec: TaxRecordDTO) => {
    if (!window.confirm(`${rec.periodLabel} ${TAX_TYPE_LABELS[rec.taxType]} kaydını silmek istiyor musunuz?`)) {
      return
    }
    setBusyId(rec.id)
    startTransition(async () => {
      const res = await deleteTaxRecordAction(rec.id)
      setBusyId(null)
      if (res.error) onFeedback(res.error, true)
      else onFeedback('Vergi kaydı silindi.')
    })
  }

  const handleDeleteTransaction = (tr: FinanceTransactionDTO) => {
    const hasSource = Boolean(tr.invoiceId || tr.payrollId || tr.taxRecordId)
    const msg = hasSource
      ? 'Bu kayıt bir fatura/bordro/vergi ödemesine bağlıdır. Sildiğinizde ilgili kaynak kayıt da tekrar "Bekliyor" durumuna çekilir. Devam edilsin mi?'
      : 'Bu gelir/gider hareketini silmek istediğinize emin misiniz?'
    if (!window.confirm(msg)) return

    setBusyId(tr.id)
    startTransition(async () => {
      const res = await deleteFinanceTransactionAction(tr.id)
      setBusyId(null)
      if (res.error) onFeedback(res.error, true)
      else onFeedback('Finansal hareket silindi.')
    })
  }

  return (
    <div className="space-y-6">
      {/* 1. ÜST BÖLÜM: CANLI KDV DENGESİ KARTLARI */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 dark:border-[#272b37]">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Canlı KDV Mahsup Özeti ({periodLabel})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dönem içi kesilen satış faturaları ile gider fişleri/faturalarındaki KDV tutarlarından otomatik hesaplanır.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCreateTax}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-amber-700 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Vergi / SGK Tahakkuku Ekle</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 dark:border-[#272b37] dark:bg-[#1a1d25]">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Hesaplanan KDV (Satışlardan)
            </span>
            <p className="mt-1 text-xl font-black text-rose-600 tabular-nums dark:text-rose-400">
              {formatTRY(totalOutputVat)}
            </p>
            <span className="text-[11px] text-slate-400">Müşterilerden tahsil edilen KDV yükü</span>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 dark:border-[#272b37] dark:bg-[#1a1d25]">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              İndirilecek KDV (Giderlerden)
            </span>
            <p className="mt-1 text-xl font-black text-emerald-600 tabular-nums dark:text-emerald-400">
              {formatTRY(totalInputVat)}
            </p>
            <span className="text-[11px] text-slate-400">Alış faturası ve KDV&apos;li gider mahsubu</span>
          </div>

          <div
            className={`rounded-xl border p-4 ${
              netVatPosition > 0
                ? 'border-amber-200/80 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20'
                : 'border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20'
            }`}
          >
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {netVatPosition >= 0 ? 'Tahmini Ödenecek Net KDV' : 'Sonraki Aya Devreden KDV'}
            </span>
            <p
              className={`mt-1 text-xl font-black tabular-nums ${
                netVatPosition > 0
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {formatTRY(Math.abs(netVatPosition))}
            </p>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Hesaplanan KDV − İndirilecek KDV
            </span>
          </div>
        </div>
      </div>

      {/* 2. VERGİ & SGK TAHAKKUK LİSTESİ */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-[#272b37]">
          <div className="flex items-center gap-2">
            <Landmark className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Vergi & SGK Beyan / Ödeme Takvimi ({taxRecords.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                KDV, Muhtasar/Stopaj, SGK Primi, Geçici ve Kurumlar vergisi tahakkukları
              </p>
            </div>
          </div>
        </div>

        {taxRecords.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Kayıtlı vergi veya SGK tahakkuku bulunmuyor
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Muhasebecinizden gelen tahakkuk fişlerini vade tarihiyle buraya ekleyip takip edebilirsiniz.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#1a1d25]">
                  <th className="px-4 py-3">Vergi Türü & Dönem</th>
                  <th className="px-4 py-3">Tahakkuk / Not</th>
                  <th className="px-4 py-3">Son Ödeme Tarihi</th>
                  <th className="px-4 py-3 text-right">Tutar</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]/60">
                {taxRecords.map((rec) => {
                  const isPaid = rec.effectiveStatus === 'paid'
                  const isOverdue = rec.effectiveStatus === 'overdue'
                  const isBusy = busyId === rec.id
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]/60">
                      <td className="px-4 py-3">
                        <span className="font-bold text-slate-900 dark:text-slate-100 block">
                          {TAX_TYPE_LABELS[rec.taxType]}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Dönem: {rec.periodLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {rec.referenceNo && (
                          <span className="block font-mono text-[11px]">
                            Tahakkuk: {rec.referenceNo}
                          </span>
                        )}
                        {rec.notes ? (
                          <span className="text-[11px] text-slate-500">{rec.notes}</span>
                        ) : (
                          !rec.referenceNo && <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                        {formatDateWithSettings(rec.dueDate)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap font-black tabular-nums text-slate-900 dark:text-slate-100">
                        {formatTRY(rec.amount)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-lg border px-2 py-0.5 text-[10px] font-bold ${
                            isPaid
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/50'
                              : isOverdue
                              ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/50'
                              : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/50'
                          }`}
                        >
                          {isPaid ? 'Ödendi' : isOverdue ? 'Gecikti' : 'Bekliyor'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleTax(rec)}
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
                            <span>{isPaid ? 'Geri Al' : 'Ödendi İşaretle'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteTax(rec)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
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

      {/* 3. ALT BÖLÜM: DETAYLI GELİR & GİDER DEFTERİ (TRANSACTIONS) */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#272b37]">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Nakit Akışı & Operasyonel Gider Defteri ({filteredTransactions.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Yazılım abonelikleri, ofis/kira, reklam harcamaları, taşeron ödemeleri ve otomatik yansıyan tüm hareketler
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCreateTransaction('expense')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Yeni Gelir / Gider Ekle</span>
          </button>
        </div>

        {/* Filtreler */}
        <div className="flex flex-col gap-2.5 border-b border-slate-100 bg-slate-50/40 p-3.5 sm:flex-row sm:items-center dark:border-[#272b37] dark:bg-[#1a1d25]/40">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Açıklama, yazılım adı, marka veya kategoride ara..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-100"
            />
          </div>

          <select
            value={txTypeFilter}
            onChange={(e) => setTxTypeFilter(e.target.value as 'all' | 'expense' | 'income')}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200"
          >
            <option value="all">Tüm Hareketler (Gelir + Gider)</option>
            <option value="expense">Sadece Giderler (-)</option>
            <option value="income">Sadece Gelirler (+)</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200"
          >
            <option value="all">Tüm Kategoriler</option>
            {(Object.entries(TRANSACTION_CATEGORY_LABELS) as [TransactionCategory, string][]).map(
              ([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              )
            )}
          </select>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="py-14 text-center">
            <Wallet className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600 mb-2" />
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Bu dönemde filtrelere uygun nakit hareketi bulunmuyor
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#1a1d25]">
                  <th className="px-4 py-3">Tarih</th>
                  <th className="px-4 py-3">Kategori & Açıklama</th>
                  <th className="px-4 py-3">Kaynak / Kanal</th>
                  <th className="px-4 py-3 text-right">KDV Payı</th>
                  <th className="px-4 py-3 text-right">Tutar</th>
                  <th className="px-4 py-3 text-right">Sil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]/60">
                {filteredTransactions.map((tr) => {
                  const sourceBadge = tr.invoiceId
                    ? 'Fatura'
                    : tr.payrollId
                    ? 'Bordro'
                    : tr.taxRecordId
                    ? 'Vergi'
                    : 'Manuel'

                  return (
                    <tr key={tr.id} className="hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]/60">
                      <td className="px-4 py-3 whitespace-nowrap font-medium tabular-nums text-slate-600 dark:text-slate-400">
                        {formatDateWithSettings(tr.transactionDate)}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {TRANSACTION_CATEGORY_LABELS[tr.category] ?? tr.category}
                          </span>
                          {tr.isRecurring && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                              <Repeat className="h-2.5 w-2.5" />
                              Aylık Sabit
                            </span>
                          )}
                          {tr.brandName && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[#222632] dark:text-slate-300">
                              {tr.brandName}
                            </span>
                          )}
                        </div>
                        {tr.description && (
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {tr.description}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-[#222632] dark:text-slate-300">
                          {sourceBadge}
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          {PAYMENT_METHOD_LABELS[tr.paymentMethod]}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums text-slate-500 dark:text-slate-400">
                        {tr.taxAmount > 0 ? (
                          <span>
                            {formatTRY(tr.taxAmount)} (%{tr.taxRate})
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>

                      <td
                        className={`px-4 py-3 text-right whitespace-nowrap font-black tabular-nums ${
                          tr.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tr.type === 'income' ? '+' : '-'}
                        {formatTRY(tr.amount)}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busyId === tr.id}
                          onClick={() => handleDeleteTransaction(tr)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer disabled:opacity-50 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                          title="Hareketi Sil"
                        >
                          {busyId === tr.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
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
