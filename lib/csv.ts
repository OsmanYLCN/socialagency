// Excel uyumlu UTF-8 BOM + CSV formül enjeksiyonuna karşı güvenli dışa aktarım yardımcısı
export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '').replace(/[\r\n]+/g, ' ')
  const neutralized = /^\s*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${neutralized.replace(/"/g, '""')}"`
}

export function downloadSafeCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<unknown>>
): void {
  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(';'))
      .join('\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
