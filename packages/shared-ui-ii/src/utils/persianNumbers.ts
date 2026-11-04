const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
const englishDigits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

export function toPersianDigits(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  return str.replace(/[0-9]/g, (d) => persianDigits[parseInt(d, 10)])
}

export function toEnglishDigits(value: string): string {
  let result = value
  for (let i = 0; i < 10; i++) {
    result = result.replace(new RegExp(persianDigits[i], 'g'), englishDigits[i])
  }
  return result
}

export function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return ''
  const num = typeof value === 'string' ? parseFloat(value) : value
  if (isNaN(num)) return ''
  return toPersianDigits(num.toLocaleString('fa-IR'))
}
