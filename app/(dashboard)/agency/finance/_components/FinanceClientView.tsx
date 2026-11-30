'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Wallet,
  Receipt,
  Users,
  Landmark,
  BarChart3,
  Plus,
  Download,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import {
  MONTH_NAMES_TR,
  TRANSACTION_CATEGORY_LABELS,
  type AgencyBillingProfile,
  type FinanceBrandOption,
  type FinanceEmployeeOption,
  type FinanceTransactionDTO,
  type InvoiceDTO,
  type PayrollRecordDTO,
  type TaxRecordDTO,
} from '../types'
import { FinanceOverviewTab } from './FinanceOverviewTab'
import { FinanceInvoicesTab } from './FinanceInvoicesTab'
import { FinancePayrollTab } from './FinancePayrollTab'
import { FinanceExpensesTaxesTab } from './FinanceExpensesTaxesTab'
import { FinanceProfitabilityTab } from './FinanceProfitabilityTab'
import {
  CreateInvoiceModal,
  PrintableInvoiceModal,
  CreateTransactionModal,
  CreateTaxModal,
  EditPayrollModal,
} from './FinanceModals'

type FinanceTabId = 'overview' | 'invoices' | 'payroll' | 'expenses_taxes' | 'profitability'
type PeriodScope = 'month' | 'quarter' | 'year' | 'all'

interface FinanceClientViewProps {
  agencyProfile: AgencyBillingProfile
  brands: FinanceBrandOption[]
  employees: FinanceEmployeeOption[]
  invoices: InvoiceDTO[]
  payrolls: PayrollRecordDTO[]
  taxRecords: TaxRecordDTO[]
  transactions: FinanceTransactionDTO[]
}

export function FinanceClientView({
  agencyProfile,
  brands,
  employees,
  invoices,
  payrolls,
  taxRecords,
  transactions,
}: FinanceClientViewProps) {
  const now = new Date()
  const [activeTab, setActiveTab] = useState<FinanceTabId>('overview')
  const [periodScope, setPeriodScope] = useState<PeriodScope>('month')
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear())
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1)

  // Modal durumları
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false)
  const [invoiceModalDir, setInvoiceModalDir] = useState<'outgoing' | 'incoming'>('outgoing')
  const [printInvoice, setPrintInvoice] = useState<InvoiceDTO | null>(null)
  const [txModalOpen, setTxModalOpen] = useState(false)
  const [txModalType, setTxModalType] = useState<'expense' | 'income'>('expense')
  const [taxModalOpen, setTaxModalOpen] = useState(false)
  const [editingPayroll, setEditingPayroll] = useState<PayrollRecordDTO | null>(null)

  // Bildirim çubuğu
  const [feedback, setFeedback] = useState<{ msg: string; isError: boolean } | null>(null)
  const showFeedback = (msg: string, isError = false) => {
    setFeedback({ msg, isError })
    setTimeout(() => setFeedback(null), 4000)
  }

  const shiftMonth = (delta: number) => {
    setPeriodScope('month')
    let nextM = selectedMonth + delta
    let nextY = selectedYear
    if (nextM < 1) {
      nextM = 12
      nextY -= 1
    } else if (nextM > 12) {
      nextM = 1
      nextY += 1
    }
    setSelectedMonth(nextM)
    setSelectedYear(nextY)
  }

  const periodLabel = useMemo(() => {
    if (periodScope === 'all') return 'Tüm Dönemler'
    if (periodScope === 'year') return `${selectedYear} Yılı`
    if (periodScope === 'quarter') return 'Son 3 Ay'
    return `${MONTH_NAMES_TR[selectedMonth - 1]} ${selectedYear}`
  }, [periodScope, selectedMonth, selectedYear])

  // Seçili döneme göre tarih eşleştirici (YYYY-MM-DD)
  const matchesPeriod = (dateStr: string): boolean => {
    if (periodScope === 'all') return true
    if (periodScope === 'year') return dateStr.startsWith(`${selectedYear}-`)
    if (periodScope === 'quarter') {
      const cutoff = new Date()
      cutoff.setMonth(cutoff.getMonth() - 3)
      const cutoffStr = cutoff.toISOString().slice(0, 10)
      return dateStr >= cutoffStr
    }
    const ym = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`
    return dateStr.startsWith(ym)
  }

  const periodTransactions = useMemo(
    () => transactions.filter((t) => matchesPeriod(t.transactionDate)),
    [transactions, periodScope, selectedYear, selectedMonth]
  )

  const periodInvoices = useMemo(
    () => invoices.filter((i) => matchesPeriod(i.issueDate)),
    [invoices, periodScope, selectedYear, selectedMonth]
  )

  const periodPayrolls = useMemo(
    () =>
      payrolls.filter((p) => {
        const ym = `${p.periodYear}-${String(p.periodMonth).padStart(2, '0')}-01`
        return matchesPeriod(ym)
      }),
    [payrolls, periodScope, selectedYear, selectedMonth]
  )

  const contractMRR = useMemo(
    () => brands.filter((b) => b.isActive).reduce((s, b) => s + b.monthlyFee, 0),
    [brands]
  )

  const fixedPayrollBase = useMemo(
    () => employees.filter((e) => e.isActive).reduce((s, e) => s + e.salary, 0),
    [employees]
  )

  const suggestedInvoiceNumber = useMemo(() => {
    const prefix = `FTR-${selectedYear}${String(selectedMonth).padStart(2, '0')}`
    const countInMonth = invoices.filter((i) => i.invoiceNumber.startsWith(prefix)).length
    return `${prefix}-${String(countInMonth + 1).padStart(3, '0')}`
  }, [invoices, selectedYear, selectedMonth])

  // Türkçe Excel uyumlu UTF-8 BOM CSV dışa aktarım
  const handleExportCsv = () => {
    const headers = [
      'Tarih',
      'Tur',
      'Kategori',
      'Marka',
      'Aciklama',
      'KDV Orani (%)',
      'KDV Tutari (TL)',
      'Toplam Tutar (TL)',
    ]
    const rows = periodTransactions.map((t) => [
      t.transactionDate,
      t.type === 'income' ? 'Gelir' : 'Gider',
      TRANSACTION_CATEGORY_LABELS[t.category] ?? t.category,
      t.brandName ?? '-',
      (t.description ?? '').replace(/"/g, '""'),
      String(t.taxRate),
      t.taxAmount.toFixed(2),
      (t.type === 'income' ? t.amount : -t.amount).toFixed(2),
    ])

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${cell}"`).join(';'))
        .join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `smaup-finans-${selectedYear}-${String(selectedMonth).padStart(2, '0')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const overdueInvoicesCount = invoices.filter(
    (i) => i.effectiveStatus === 'overdue' && i.status !== 'cancelled'
  ).length
  const pendingPayrollCount = payrolls.filter(
    (p) =>
      p.periodYear === selectedYear &&
      p.periodMonth === selectedMonth &&
      p.status === 'pending'
  ).length
  const pendingTaxCount = taxRecords.filter(
    (t) => t.effectiveStatus === 'pending' || t.effectiveStatus === 'overdue'
  ).length

  const TABS: Array<{
    id: FinanceTabId
    label: string
    icon: React.ElementType
    badge?: number
  }> = [
    { id: 'overview', label: 'Genel Bakış & Nakit Akışı', icon: Wallet },
    {
      id: 'invoices',
      label: 'Faturalar & Tahsilat',
      icon: Receipt,
      badge: overdueInvoicesCount > 0 ? overdueInvoicesCount : undefined,
    },
    {
      id: 'payroll',
      label: 'Çalışan Maaş & Bordro',
      icon: Users,
      badge: pendingPayrollCount > 0 ? pendingPayrollCount : undefined,
    },
    {
      id: 'expenses_taxes',
      label: 'Giderler & Vergiler',
      icon: Landmark,
      badge: pendingTaxCount > 0 ? pendingTaxCount : undefined,
    },
    { id: 'profitability', label: 'Müşteri Kârlılık Analizi', icon: BarChart3 },
  ]

  // Tek satır sekme kaydırma ve sağ/sol ok görünürlüğü kontrolü
  const tabsScrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const checkTabsOverflow = useCallback(() => {
    const el = tabsScrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 4)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    const el = tabsScrollRef.current
    if (!el) return
    checkTabsOverflow()

    const observer = new ResizeObserver(() => {
      checkTabsOverflow()
    })
    observer.observe(el)
    if (el.firstElementChild) {
      observer.observe(el.firstElementChild)
    }

    window.addEventListener('resize', checkTabsOverflow)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', checkTabsOverflow)
    }
  }, [checkTabsOverflow, overdueInvoicesCount, pendingPayrollCount, pendingTaxCount])

  // Aktif sekme değiştiğinde kırpılmışsa görünür alana kaydır
  useEffect(() => {
    const el = tabsScrollRef.current
    if (!el) return
    const activeBtn = el.querySelector<HTMLButtonElement>(`[data-tab-id="${activeTab}"]`)
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
    }
  }, [activeTab])

  const scrollTabs = (dir: 'left' | 'right') => {
    const el = tabsScrollRef.current
    if (!el) return
    const step = Math.max(180, Math.round(el.clientWidth * 0.55))
    el.scrollBy({
      left: dir === 'left' ? -step : step,
      behavior: 'smooth',
    })
  }

  return (
    <div className="space-y-6">
      {/* Üst Başlık & Hızlı Aksiyon Barı */}
      <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-6 lg:flex-row lg:items-center lg:justify-between dark:border-[#272b37]">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/60 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Wallet className="h-3.5 w-3.5" />
              Finans & Muhasebe Merkezi
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            {agencyProfile.name} — Finans Yönetimi
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Müşteri faturalarını, personel maaş bordrolarını, KDV/stopaj yükümlülüklerini ve gerçek zamanlı nakit kârlılığını yönetin.
          </p>
        </div>

        {/* Hızlı Ekleme & Dışa Aktarma Butonları */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            title="Seçili dönemin finansal hareketlerini Excel uyumlu CSV olarak indir"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors cursor-pointer dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200 dark:hover:bg-[#222632]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV İndir</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTxModalType('expense')
              setTxModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 shadow-2xs hover:bg-slate-50 transition-colors cursor-pointer dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-100 dark:hover:bg-[#222632]"
          >
            <Plus className="h-3.5 w-3.5 text-rose-500" />
            <span>Gelir / Gider Ekle</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInvoiceModalDir('outgoing')
              setInvoiceModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-700 transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Yeni Fatura Kes / Ekle</span>
          </button>
        </div>
      </div>

      {/* Tek Satır Yatay Kaydırmalı Sekme Menüsü & Dönem Seçici */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 shadow-2xs md:flex-row md:items-center md:justify-between dark:border-[#272b37] dark:bg-[#16181f]">
        {/* Sol: Tek Satır Yatay Kaydırmalı Sekmeler + Sağ/Sol Ok Butonları */}
        <div className="relative flex min-w-0 flex-1 items-center">
          {canScrollLeft && (
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-white via-white/95 to-transparent pr-5 dark:from-[#16181f] dark:via-[#16181f]/95">
              <button
                type="button"
                onClick={() => scrollTabs('left')}
                aria-label="Sekmeleri sola kaydır"
                title="Sola Kaydır"
                className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-sm transition-all hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600 active:scale-95 cursor-pointer dark:border-[#323848] dark:bg-[#1e222d] dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-400"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          )}

          <div
            ref={tabsScrollRef}
            onScroll={checkTabsOverflow}
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && (canScrollLeft || canScrollRight)) {
                e.currentTarget.scrollLeft += e.deltaY
              }
            }}
            className="w-full overflow-x-auto scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            <div className="flex w-max items-center gap-1 py-0.5">
              {TABS.map((tab) => {
                const Icon = tab.icon
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-tab-id={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#222632] dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span
                        className={`inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1.5 text-[10px] leading-none font-black tabular-nums ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {canScrollRight && (
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-white via-white/95 to-transparent pl-5 dark:from-[#16181f] dark:via-[#16181f]/95">
              <button
                type="button"
                onClick={() => scrollTabs('right')}
                aria-label="Sekmeleri sağa kaydır"
                title="Sağa Kaydır"
                className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-sm transition-all hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600 active:scale-95 cursor-pointer dark:border-[#323848] dark:bg-[#1e222d] dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-400"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Sağ: Ay / Dönem Filtresi (Sabit Tek Satır) */}
        <div className="flex shrink-0 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-100 pt-2 sm:justify-end md:border-t-0 md:border-l md:border-slate-200/80 md:pt-0 md:pl-3 dark:border-[#272b37] dark:md:border-[#272b37]">
          <div className="inline-flex h-9 shrink-0 items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-[#272b37] dark:bg-[#1a1d25]">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:bg-[#222632]"
              title="Önceki Ay"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPeriodScope('month')}
              className="px-2.5 py-1 text-xs font-bold text-slate-800 cursor-pointer dark:text-slate-200"
            >
              {MONTH_NAMES_TR[selectedMonth - 1]} {selectedYear}
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:bg-[#222632]"
              title="Sonraki Ay"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <select
            value={periodScope}
            onChange={(e) => setPeriodScope(e.target.value as PeriodScope)}
            className="h-9 shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200"
          >
            <option value="month">Seçili Ay</option>
            <option value="quarter">Son 3 Ay</option>
            <option value="year">{selectedYear} Tüm Yıl</option>
            <option value="all">Tüm Zamanlar</option>
          </select>
        </div>
      </div>

      {/* Anlık İşlem Geri Bildirim Mesajı */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold animate-in fade-in duration-150 ${
            feedback.isError
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
          }`}
        >
          {feedback.isError ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Aktif Sekme İçeriği */}
      {activeTab === 'overview' && (
        <FinanceOverviewTab
          periodLabel={periodLabel}
          allTransactions={transactions}
          periodTransactions={periodTransactions}
          periodInvoices={periodInvoices}
          allInvoices={invoices}
          periodPayrolls={periodPayrolls}
          allTaxRecords={taxRecords}
          contractMRR={contractMRR}
          fixedPayrollBase={fixedPayrollBase}
          onNavigateTab={(t) => setActiveTab(t)}
        />
      )}

      {activeTab === 'invoices' && (
        <FinanceInvoicesTab
          invoices={periodScope === 'month' ? periodInvoices : invoices.filter((i) => matchesPeriod(i.issueDate))}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          onOpenCreateInvoice={(dir = 'outgoing') => {
            setInvoiceModalDir(dir)
            setInvoiceModalOpen(true)
          }}
          onOpenPrintInvoice={(inv) => setPrintInvoice(inv)}
          onFeedback={showFeedback}
        />
      )}

      {activeTab === 'payroll' && (
        <FinancePayrollTab
          payrolls={payrolls}
          employees={employees}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          onEditPayroll={(rec) => setEditingPayroll(rec)}
          onFeedback={showFeedback}
        />
      )}

      {activeTab === 'expenses_taxes' && (
        <FinanceExpensesTaxesTab
          periodLabel={periodLabel}
          periodInvoices={periodInvoices}
          periodTransactions={periodTransactions}
          taxRecords={taxRecords}
          onOpenCreateTax={() => setTaxModalOpen(true)}
          onOpenCreateTransaction={(t = 'expense') => {
            setTxModalType(t)
            setTxModalOpen(true)
          }}
          onFeedback={showFeedback}
        />
      )}

      {activeTab === 'profitability' && (
        <FinanceProfitabilityTab
          periodLabel={periodLabel}
          brands={brands}
          periodInvoices={periodInvoices}
          periodTransactions={periodTransactions}
          fixedPayrollBase={fixedPayrollBase}
        />
      )}

      {/* Modallar */}
      <CreateInvoiceModal
        isOpen={invoiceModalOpen}
        defaultDirection={invoiceModalDir}
        suggestedInvoiceNumber={suggestedInvoiceNumber}
        brands={brands}
        onClose={() => setInvoiceModalOpen(false)}
        onSuccess={(msg) => showFeedback(msg)}
      />

      <PrintableInvoiceModal
        invoice={printInvoice}
        agency={agencyProfile}
        onClose={() => setPrintInvoice(null)}
      />

      <CreateTransactionModal
        isOpen={txModalOpen}
        defaultType={txModalType}
        brands={brands}
        onClose={() => setTxModalOpen(false)}
        onSuccess={(msg) => showFeedback(msg)}
      />

      <CreateTaxModal
        isOpen={taxModalOpen}
        defaultPeriodLabel={`${MONTH_NAMES_TR[selectedMonth - 1]} ${selectedYear}`}
        onClose={() => setTaxModalOpen(false)}
        onSuccess={(msg) => showFeedback(msg)}
      />

      <EditPayrollModal
        record={editingPayroll}
        onClose={() => setEditingPayroll(null)}
        onSuccess={(msg) => showFeedback(msg)}
      />
    </div>
  )
}
