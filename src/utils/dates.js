export function parseLocalDate(dateStr) {
  if (!dateStr) return new Date()
  const [year, month, day] = dateStr.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function formatShortDate(dateStr) {
  const date = parseLocalDate(dateStr)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatMonthYear(dateStr) {
  const date = parseLocalDate(dateStr)
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export function getTodayStr() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getLocalTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || ''
}

export function localDateQuery(currentDate = getTodayStr()) {
  const params = new URLSearchParams()
  params.set('current_date', currentDate)
  const timezone = getLocalTimeZone()
  if (timezone) params.set('timezone', timezone)
  return params.toString()
}

export function formatFullDate(dateStr) {
  const date = parseLocalDate(dateStr)
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}
