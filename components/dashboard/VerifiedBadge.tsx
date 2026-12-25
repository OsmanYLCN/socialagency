import { BadgeCheck } from 'lucide-react'

interface VerifiedBadgeProps {
  size?: 'sm' | 'md' | 'lg'
  showLabel?: boolean
  className?: string
}

// Doğrulanmış (Mavi Tikli) ajans rozeti
export function VerifiedBadge({
  size = 'md',
  showLabel = false,
  className = '',
}: VerifiedBadgeProps) {
  const iconSize =
    size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'

  if (!showLabel) {
    return (
      <span
        title="Doğrulanmış Ajans (Mavi Tik)"
        aria-label="Doğrulanmış Ajans"
        className={`inline-flex shrink-0 items-center justify-center text-sky-500 dark:text-sky-400 ${className}`}
      >
        <BadgeCheck className={`${iconSize} fill-sky-500/15`} />
      </span>
    )
  }

  return (
    <span
      title="Süper Admin tarafından doğrulanmış ajans"
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-200/90 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300 ${className}`}
    >
      <BadgeCheck className={`${iconSize} fill-sky-500/20 text-sky-500 dark:text-sky-400`} />
      <span>Doğrulanmış Ajans</span>
    </span>
  )
}
