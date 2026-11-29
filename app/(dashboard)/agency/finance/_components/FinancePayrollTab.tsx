'use client'

import { useState, useTransition } from 'react'
import {
  Users,
  Sparkles,
  CheckCheck,
  CheckCircle2,
  RotateCcw,
  Pencil,
  Trash2,
  Copy,
  Check,
  Loader2,
} from 'lucide-react'
import {
  formatTRY,
  MONTH_NAMES_TR,
  type FinanceEmployeeOption,
  type PayrollRecordDTO,
} from '../types'
import {
  generateMonthlyPayrollAction,
  togglePayrollPaidAction,
  payAllPendingPayrollAction,
  deletePayrollRecordAction,
} from '@/app/actions/finance'

interface FinancePayrollTabProps {
  payrolls: PayrollRecordDTO[]
  employees: FinanceEmployeeOption[]
  selectedYear: number
  selectedMonth: number
  onEditPayroll: (record: PayrollRecordDTO) => void
  onFeedback: (msg: string, isError?: boolean) => void
}

export function FinancePayrollTab({
  payrolls,
  employees,
  selectedYear,
  selectedMonth,
  onEditPayroll,
  onFeedback,
}: FinancePayrollTabProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [isGenerating, startGenerateTransition] = useTransition()
  const [isPayingAll, startPayAllTransition] = useTransition()
  const [, startItemTransition] = useTransition()

  const periodRecords = payrolls.filter(
    (p) => p.periodYear === selectedYear && p.periodMonth === selectedMonth
  )

  const totalBase = periodRecords.reduce((s, p) => s + p.baseSalary, 0)
  const totalBonus = periodRecords.reduce((s, p) => s + p.bonusAmount, 0)
  const totalDeduction = periodRecords.reduce((s, p) => s + p.deductionAmount, 0)
  const totalEmployerSgk = periodRecords.reduce((s, p) => s + p.employerTaxSgk, 0)
  const totalNetPayable = periodRecords.reduce((s, p) => s + p.netPayable, 0)
  const paidSum = periodRecords
    .filter((p) => p.status === 'paid')
    .reduce((s, p) => s + p.netPayable + p.employerTaxSgk, 0)
  const pendingCount = periodRecords.filter((p) => p.status === 'pending').length

  const activeEmployeesCount = employees.filter((e) => e.isActive).length

  const handleCopyIban = (id: string, iban: string) => {
    if (!iban) return
    navigator.clipboard
      .writeText(iban)
      .then(() => {
        setCopiedId(id)
        setTimeout(() => setCopiedId(null), 2000)
      })
      .catch(() => {})
  }

  const handleGenerate = () => {
    startGenerateTransition(async () => {
      const res = await generateMonthlyPayrollAction(selectedYear, selectedMonth)
      if (res.error) {
        onFeedback(res.error, true)
      } else {
        onFeedback(
          `${MONTH_NAMES_TR[selectedMonth - 1]} ${selectedYear} dönemi için ${res.createdCount ?? 0} çalışan bordrosu oluşturuldu.`
        )
      }
    })
  }

  const handlePayAll = () => {
    if (
      !window.confirm(
        `${MONTH_NAMES_TR[selectedMonth - 1]} ${selectedYear} dönemindeki bekleyen ${pendingCount} çalışan maaşını ödendi olarak işaretleyip gider defterine işlemek istiyor musunuz?`
      )
    ) {
      return
    }
    startPayAllTransition(async () => {
      const res = await payAllPendingPayrollAction(selectedYear, selectedMonth)
      if (res.error) onFeedback(res.error, true)
      else onFeedback(`${res.paidCount ?? 0} çalışanın maaşı ödendi olarak kaydedildi.`)
    })
  }

  const handleTogglePaid = (rec: PayrollRecordDTO) => {
    const nextPaid = rec.status !== 'paid'
    setBusyId(rec.id)
    startItemTransition(async () => {
      const res = await togglePayrollPaidAction(rec.id, nextPaid)
      setBusyId(null)
      if (res.error) onFeedback(res.error, true)
      else {
        onFeedback(
          nextPaid
            ? `${rec.employeeName} maaş ödemesi onaylandı ve giderlere eklendi.`
            : `${rec.employeeName} maaş kaydı bekleyen duruma geri alındı.`
        )
      }
    })
  }

  const handleDelete = (rec: PayrollRecordDTO) => {
    if (!window.confirm(`${rec.employeeName} bu ayki bordro kaydını silmek istiyor musunuz?`)) {
      return
    }
    setBusyId(rec.id)
    startItemTransition(async () => {
      const res = await deletePayrollRecordAction(rec.id)
      setBusyId(null)
      if (res.error) onFeedback(res.error, true)
      else onFeedback('Bordro kaydı silindi.')
    })
  }

  return (
    <div className="space-y-5">
      {/* Üst Dönem Bordro Üretim & Toplu Ödeme Barı */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#272b37] dark:bg-[#16181f]">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {MONTH_NAMES_TR[selectedMonth - 1]} {selectedYear} Personel Maaş & Bordro Listesi
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Aktif {activeEmployeesCount} çalışanın baz maaş, prim, avans kesintisi, SGK işveren maliyeti ve IBAN ödeme durumunu yönetin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>Dönem Bordrosunu Oluştur</span>
          </button>

          {pendingCount > 0 && (
            <button
              type="button"
              disabled={isPayingAll}
              onClick={handlePayAll}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isPayingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" />
              )}
              <span>Bekleyenleri Öde ({pendingCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* 4'lü Bordro Özeti */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-[#272b37] dark:bg-[#16181f]">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Baz Maaş Toplamı
          </span>
          <p className="mt-0.5 text-lg font-black text-slate-900 tabular-nums dark:text-slate-100">
            {formatTRY(totalBase)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-[#272b37] dark:bg-[#16181f]">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Prim (+) / Kesinti (-)
          </span>
          <p className="mt-0.5 text-lg font-black tabular-nums text-slate-900 dark:text-slate-100">
            <span className="text-emerald-600 dark:text-emerald-400">+{formatTRY(totalBonus)}</span>{' '}
            <span className="text-xs text-slate-400">/</span>{' '}
            <span className="text-rose-600 dark:text-rose-400">-{formatTRY(totalDeduction)}</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-[#272b37] dark:bg-[#16181f]">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Ödenecek Net Maaş (+SGK: {formatTRY(totalEmployerSgk)})
          </span>
          <p className="mt-0.5 text-lg font-black text-indigo-600 tabular-nums dark:text-indigo-400">
            {formatTRY(totalNetPayable)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-[#272b37] dark:bg-[#16181f]">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Gerçekleşen Maaş Çıkışı
          </span>
          <p className="mt-0.5 text-lg font-black text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatTRY(paidSum)}
          </p>
        </div>
      </div>

      {/* Bordro Tablosu */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden dark:border-[#272b37] dark:bg-[#16181f]">
        {periodRecords.length === 0 ? (
          <div className="py-16 text-center px-4">
            <Users className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600 mb-2.5" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              {MONTH_NAMES_TR[selectedMonth - 1]} {selectedYear} için henüz bordro kaydı oluşturulmamış
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500 max-w-md mx-auto">
              &ldquo;Dönem Bordrosunu Oluştur&rdquo; butonuna tıklayarak çalışanlarınızın tanımlı maaşlarını bu aya aktarabilirsiniz.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#1a1d25]">
                  <th className="px-4 py-3">Çalışan & Departman</th>
                  <th className="px-4 py-3">IBAN</th>
                  <th className="px-4 py-3 text-right">Baz Maaş</th>
                  <th className="px-4 py-3 text-right">Prim / Kesinti</th>
                  <th className="px-4 py-3 text-right">SGK / Vergi</th>
                  <th className="px-4 py-3 text-right">Net Ödenecek</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]/60">
                {periodRecords.map((rec) => {
                  const isPaid = rec.status === 'paid'
                  const isBusy = busyId === rec.id
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]/60 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-900 dark:text-slate-100">
                          {rec.employeeName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {rec.title} • {rec.department}
                        </p>
                        {rec.note && (
                          <p className="mt-0.5 text-[10px] text-indigo-600 dark:text-indigo-400">
                            Not: {rec.note}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {rec.iban ? (
                          <button
                            type="button"
                            onClick={() => handleCopyIban(rec.id, rec.iban)}
                            title="IBAN Kopyala"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700 hover:border-indigo-300 hover:text-indigo-600 cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300"
                          >
                            <span>
                              {rec.iban.length > 14
                                ? `${rec.iban.slice(0, 8)}...${rec.iban.slice(-4)}`
                                : rec.iban}
                            </span>
                            {copiedId === rec.id ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3 text-slate-400" />
                            )}
                          </button>
                        ) : (
                          <span className="text-[11px] italic text-slate-400">Tanımsız</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                        {formatTRY(rec.baseSalary)}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                        {rec.bonusAmount === 0 && rec.deductionAmount === 0 ? (
                          <span className="text-slate-400">-</span>
                        ) : (
                          <div className="space-y-0.5">
                            {rec.bonusAmount > 0 && (
                              <span className="block text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                +{formatTRY(rec.bonusAmount)}
                              </span>
                            )}
                            {rec.deductionAmount > 0 && (
                              <span className="block text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                -{formatTRY(rec.deductionAmount)}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-400">
                        {rec.employerTaxSgk > 0 ? formatTRY(rec.employerTaxSgk) : '-'}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-black tabular-nums text-slate-900 dark:text-slate-100">
                        {formatTRY(rec.netPayable)}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[10px] font-bold ${
                            isPaid
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/50'
                              : 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/50'
                          }`}
                        >
                          {isPaid ? 'Ödendi' : 'Ödeme Bekliyor'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTogglePaid(rec)}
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
                            <span>{isPaid ? 'Geri Al' : 'Maaşı Öde'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditPayroll(rec)}
                            title="Prim, Kesinti veya SGK Düzenle"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 transition-colors cursor-pointer dark:text-slate-400 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-400"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(rec)}
                            title="Bordro Kaydını Sil"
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
