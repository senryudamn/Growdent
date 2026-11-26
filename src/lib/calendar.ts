export interface CalendarEventInput {
  title: string
  details: string
  location?: string
  startIso: string // Contoh: '2026-12-01T08:00:00+07:00'
  endIso?: string
}

function toGoogleUtcStamp(iso: string): string {
  const date = new Date(iso)
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
}

export function buildGoogleCalendarUrl(event: CalendarEventInput): string {
  const start = toGoogleUtcStamp(event.startIso)
  const endDate = event.endIso
    ? new Date(event.endIso)
    : new Date(new Date(event.startIso).getTime() + 60 * 60 * 1000)
  const end = toGoogleUtcStamp(endDate.toISOString())

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${start}/${end}`,
    details: event.details,
    location: event.location ?? 'Universitas Negeri Yogyakarta / Daring',
  })

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}