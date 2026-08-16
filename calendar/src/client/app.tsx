import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  CalendarDays,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  HelpCircle,
  Link as LinkIcon,
  Loader2,
  LogOut,
  MapPin,
  RotateCw,
  Users,
  Video,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AppFrameContent,
  AppHeader,
  AppShell,
  Avatar,
  AvatarFallback,
  Button,
  DesktopOnly,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  MoldableLoadingScreen,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  SearchField,
  Toolbar,
  ToolbarActions,
  useWorkspace,
} from '@moldable-ai/ui'
import { cn } from '@/lib/utils'
import type { CalendarUiIntent } from '../shared/ui-intent'
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parse,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { z } from 'zod'

type ResponseStatus = 'accepted' | 'tentative' | 'declined' | 'needsAction'

interface Attendee {
  email?: string | null
  displayName?: string | null
  responseStatus?: string | null
  optional?: boolean | null
  organizer?: boolean | null
  self?: boolean | null
}

interface CalendarEvent {
  id: string
  iCalUID?: string
  title: string
  start: string
  end: string
  isAllDay?: boolean
  location?: string
  link?: string
  status?: string
  colorId?: string
  organizer?: {
    email?: string | null
    displayName?: string | null
    self?: boolean | null
  } | null
  attendees?: Attendee[]
  selfResponseStatus?: string | null
  conferenceUrl?: string | null
  conferenceProvider?: string | null
  // Derived client-side.
  isPastEvent?: boolean
}

// Google Calendar colorId mapping (standard colors). These are *data* — the hue
// belongs to the event — while all surrounding surfaces use design-system tokens.
const GOOGLE_COLORS: Record<string, string> = {
  '1': '#7986cb', // Lavender
  '2': '#33b679', // Sage
  '3': '#8e24aa', // Grape
  '4': '#e67c73', // Flamingo
  '5': '#fbc02d', // Banana
  '6': '#f4511e', // Tangerine
  '7': '#039be5', // Peacock
  '8': '#616161', // Graphite
  '9': '#3f51b5', // Blueberry
  '10': '#0b8043', // Basil
  '11': '#d50000', // Tomato
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/

const attendeeSchema = z.object({
  email: z.string().nullable().optional(),
  displayName: z.string().nullable().optional(),
  responseStatus: z.string().nullable().optional(),
  optional: z.boolean().nullable().optional(),
  organizer: z.boolean().nullable().optional(),
  self: z.boolean().nullable().optional(),
})

const apiEventSchema = z.object({
  id: z.string().nullable().optional(),
  iCalUID: z.string().nullable().optional(),
  title: z.string().nullable().optional(),
  start: z.string().nullable().optional(),
  end: z.string().nullable().optional(),
  isAllDay: z.boolean().optional(),
  location: z.string().nullable().optional(),
  link: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  colorId: z.string().nullable().optional(),
  organizer: z
    .object({
      email: z.string().nullable().optional(),
      displayName: z.string().nullable().optional(),
      self: z.boolean().nullable().optional(),
    })
    .nullable()
    .optional(),
  attendees: z.array(attendeeSchema).optional(),
  selfResponseStatus: z.string().nullable().optional(),
  conferenceUrl: z.string().nullable().optional(),
  conferenceProvider: z.string().nullable().optional(),
})

// All-day events arrive as a date-only string ('2026-05-29'). parseISO would
// read that as local midnight and can drift across timezones; parse the raw
// y-M-d into a local date so the event lands on the intended calendar cell.
function parseEventDay(event: Pick<CalendarEvent, 'start' | 'isAllDay'>): Date {
  if (event.isAllDay && DATE_ONLY_RE.test(event.start)) {
    return parse(event.start, 'yyyy-MM-dd', new Date())
  }
  return parseISO(event.start)
}

function isValidDate(date: Date): boolean {
  return !Number.isNaN(date.getTime())
}

function isValidEventRange(
  event: Pick<CalendarEvent, 'start' | 'end' | 'isAllDay'>,
) {
  if (event.isAllDay) {
    return (
      DATE_ONLY_RE.test(event.start) &&
      DATE_ONLY_RE.test(event.end) &&
      isValidDate(parseEventDay(event))
    )
  }

  return isValidDate(parseISO(event.start)) && isValidDate(parseISO(event.end))
}

function eventOccursOnDay(event: CalendarEvent, day: Date): boolean {
  if (!event.isAllDay) {
    const start = parseISO(event.start)
    const end = parseISO(event.end)
    if (!isValidDate(start) || !isValidDate(end)) return false

    const dayStart = startOfDay(day)
    const nextDay = addDays(dayStart, 1)
    return start < nextDay && end > dayStart
  }

  const start = startOfDay(parseEventDay(event))
  const end =
    event.end && DATE_ONLY_RE.test(event.end)
      ? startOfDay(parse(event.end, 'yyyy-MM-dd', new Date()))
      : start

  const inclusiveEnd = new Date(end)
  if (inclusiveEnd > start) {
    inclusiveEnd.setDate(inclusiveEnd.getDate() - 1)
  }

  const target = startOfDay(day).getTime()
  return target >= start.getTime() && target <= inclusiveEnd.getTime()
}

function eventSortTime(event: CalendarEvent): number {
  return event.isAllDay
    ? parseEventDay(event).getTime()
    : parseISO(event.start).getTime()
}

function normalizeCalendarEvents(value: unknown): CalendarEvent[] {
  const parsed = z.array(apiEventSchema).safeParse(value)
  if (!parsed.success) return []

  return parsed.data.flatMap((event): CalendarEvent[] => {
    if (!event.id || !event.start || !event.end) return []

    const normalized: CalendarEvent = {
      id: event.id,
      iCalUID: event.iCalUID ?? undefined,
      title: event.title ?? 'Untitled event',
      start: event.start,
      end: event.end,
      isAllDay: event.isAllDay,
      location: event.location ?? undefined,
      link: event.link ?? undefined,
      status: event.status ?? undefined,
      colorId: event.colorId ?? undefined,
      organizer: event.organizer ?? undefined,
      attendees: event.attendees,
      selfResponseStatus: event.selfResponseStatus ?? undefined,
      conferenceUrl: event.conferenceUrl ?? undefined,
      conferenceProvider: event.conferenceProvider ?? undefined,
    }

    return isValidEventRange(normalized) ? [normalized] : []
  })
}

function eventColor(event: CalendarEvent): string | null {
  return event.colorId ? (GOOGLE_COLORS[event.colorId] ?? null) : null
}

function initials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.split('@')[0] || ''
  if (!source) return '?'
  const parts = source.split(/[\s._-]+/).filter(Boolean)
  if (parts.length === 0) return source.slice(0, 2).toUpperCase()
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function attendeeName(attendee: Attendee): string {
  return attendee.displayName || attendee.email || 'Guest'
}

export default function FullPage() {
  const { workspaceId, fetchWithWorkspace } = useWorkspace()
  const [connectLoading, setConnectLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [authenticated, setAuthenticated] = useState(false)
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [slideDir, setSlideDir] = useState<'next' | 'prev' | null>(null)
  const [search, setSearch] = useState('')
  const [errorDismissed, setErrorDismissed] = useState(false)
  const queryClient = useQueryClient()
  const touchStartRef = useRef<number | null>(null)
  const seenIntentIds = useRef<Set<string>>(new Set())

  const visibleRange = useMemo(() => {
    return {
      start: startOfWeek(startOfMonth(currentMonth)),
      end: endOfWeek(endOfMonth(currentMonth)),
    }
  }, [currentMonth])

  const {
    data: eventsData,
    isLoading: queryLoading,
    isFetching,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: [
      'events',
      workspaceId,
      visibleRange.start.toISOString(),
      visibleRange.end.toISOString(),
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        timeMin: visibleRange.start.toISOString(),
        timeMax: visibleRange.end.toISOString(),
      })
      const res = await fetchWithWorkspace(`/api/events?${params.toString()}`)
      if (res.status === 401) {
        setAuthenticated(false)
        throw new Error('Unauthorized')
      }
      if (!res.ok) throw new Error('Failed to fetch events')
      const data = await res.json()
      setAuthenticated(true)
      return normalizeCalendarEvents(data.events)
    },
    retry: false,
  })

  const events = useMemo(() => eventsData || [], [eventsData])
  const loading = queryLoading && !eventsData
  // Distinguish a genuine fetch failure (banner-worthy) from "Unauthorized",
  // which routes to the connect screen instead.
  const isAuthError =
    queryError instanceof Error && queryError.message === 'Unauthorized'
  const loadError = queryError && !isAuthError ? queryError : null
  const showErrorBanner = Boolean(loadError) && !errorDismissed
  const showConnectScreen = isAuthError || (!authenticated && !loadError)

  useEffect(() => {
    if (queryError) setErrorDismissed(false)
  }, [queryError])

  const selectDate = useCallback((day: Date) => {
    setSelectedDate(day)
  }, [])

  const consumeUiIntent = useCallback(async () => {
    const response = await fetchWithWorkspace('/api/moldable/ui-intent')
    if (!response.ok) return
    const intent = (await response.json()) as CalendarUiIntent | null
    if (!intent || seenIntentIds.current.has(intent.id)) return

    if (intent.view === 'day') {
      const day = parse(intent.entityId, 'yyyy-MM-dd', new Date())
      selectDate(day)
      setCurrentMonth(day)
    } else {
      const month = parse(`${intent.entityId}-01`, 'yyyy-MM-dd', new Date())
      setCurrentMonth(month)
      setSelectedDate(month)
    }

    seenIntentIds.current.add(intent.id)
    await fetchWithWorkspace(
      `/api/moldable/ui-intent?id=${encodeURIComponent(intent.id)}`,
      { method: 'DELETE' },
    )
  }, [fetchWithWorkspace, selectDate])

  useEffect(() => {
    void consumeUiIntent()
    const handleDriveMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string
        workspaceId?: string
        targetAppId?: string
        method?: string
      }
      if (data.type !== 'moldable:app-api-changed') return
      if (data.targetAppId !== 'calendar' || data.workspaceId !== workspaceId)
        return
      if (data.method?.startsWith('calendar.')) {
        void queryClient.invalidateQueries({
          queryKey: ['events', workspaceId],
        })
      }
      void consumeUiIntent()
    }
    window.addEventListener('message', handleDriveMessage)
    return () => window.removeEventListener('message', handleDriveMessage)
  }, [consumeUiIntent, queryClient, workspaceId])

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'oauth-success') {
        refetch()
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [refetch])

  const handleConnect = async () => {
    setConnectLoading(true)
    setError(null)

    try {
      const response = await fetchWithWorkspace('/api/auth/login')
      const data = await response.json()

      if (data.error) {
        setError(data.details || data.error)
        return
      }

      if (window.parent !== window) {
        window.parent.postMessage(
          { type: 'moldable:open-url', url: data.url },
          '*',
        )
      } else {
        window.open(data.url, '_blank')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get auth URL')
    } finally {
      setConnectLoading(false)
    }
  }

  const handleDisconnect = async () => {
    try {
      await fetchWithWorkspace('/api/auth/logout', { method: 'POST' })
      setAuthenticated(false)
      queryClient.setQueryData(['events', workspaceId], [])
      queryClient.invalidateQueries({ queryKey: ['events', workspaceId] })
    } catch (err) {
      console.error('Failed to disconnect', err)
    }
  }

  const formatTime = (dateStr: string) => format(parseISO(dateStr), 'h:mm aa')

  const formatTimeRange = (start: string, end: string) =>
    `${formatTime(start)} – ${formatTime(end)}`

  // The connected account email surfaces from event organizers/attendees that
  // are flagged `self` — the cheapest reliable identity signal we have.
  const accountEmail = useMemo(() => {
    for (const event of events) {
      if (event.organizer?.self && event.organizer.email)
        return event.organizer.email
      const self = event.attendees?.find((a) => a.self)
      if (self?.email) return self.email
    }
    return null
  }, [events])

  const matchesSearch = useCallback(
    (event: CalendarEvent) => {
      const q = search.trim().toLowerCase()
      if (!q) return true
      return [
        event.title,
        event.location,
        event.conferenceProvider,
        event.organizer?.displayName,
        event.organizer?.email,
        ...(event.attendees ?? []).flatMap((a) => [a.displayName, a.email]),
      ]
        .filter(Boolean)
        .join('\n')
        .toLowerCase()
        .includes(q)
    },
    [search],
  )

  const dayEventsFor = useCallback(
    (day: Date) => {
      const now = new Date()
      return events
        .filter((e) => eventOccursOnDay(e, day))
        .filter(matchesSearch)
        .map((e) => ({
          ...e,
          isPastEvent: !e.isAllDay && parseISO(e.end) < now,
        }))
        .sort((a, b) => {
          if (a.isAllDay && !b.isAllDay) return -1
          if (!a.isAllDay && b.isAllDay) return 1
          return eventSortTime(a) - eventSortTime(b)
        })
    },
    [events, matchesSearch],
  )

  const selectedDayEvents = useMemo(
    () => dayEventsFor(selectedDate),
    [dayEventsFor, selectedDate],
  )
  const allDayEvents = useMemo(
    () => selectedDayEvents.filter((e) => e.isAllDay),
    [selectedDayEvents],
  )
  const timedEvents = useMemo(
    () => selectedDayEvents.filter((e) => !e.isAllDay),
    [selectedDayEvents],
  )

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth)
    const monthEnd = endOfMonth(monthStart)
    const startDate = startOfWeek(monthStart)
    const endDate = endOfWeek(monthEnd)
    return eachDayOfInterval({ start: startDate, end: endDate })
  }, [currentMonth])

  const nextMonth = useCallback(() => {
    setSlideDir('next')
    setCurrentMonth((m) => addMonths(m, 1))
  }, [])
  const prevMonth = useCallback(() => {
    setSlideDir('prev')
    setCurrentMonth((m) => subMonths(m, 1))
  }, [])
  const goToToday = () => {
    const today = new Date()
    setSlideDir(today > currentMonth ? 'next' : 'prev')
    setCurrentMonth(today)
    selectDate(today)
  }

  // Re-arm the slide animation by toggling the data attribute each navigation.
  const [animKey, setAnimKey] = useState(0)
  useEffect(() => {
    if (slideDir) setAnimKey((k) => k + 1)
  }, [currentMonth, slideDir])

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartRef.current === null) return
    const deltaX = touchStartRef.current - e.changedTouches[0].clientX
    if (Math.abs(deltaX) > 60) {
      if (deltaX > 0) nextMonth()
      else prevMonth()
    }
    touchStartRef.current = null
  }

  // Keyboard navigation when the grid is focused — the accessible, discoverable
  // replacement for the old wheel-jacking. Wheel-to-change-month is removed so
  // the grid's own scrollbar works on busy months.
  const handleGridKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault()
      prevMonth()
    } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault()
      nextMonth()
    }
  }

  const openExternalLink = (url: string) => {
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'moldable:open-url', url }, '*')
    } else {
      window.open(url, '_blank')
    }
  }

  if (loading) {
    return <CalendarLoadingScreen />
  }

  if (showConnectScreen) {
    return (
      <AppShell title="Calendar">
        <AppFrameContent
          className="flex flex-col items-center justify-center p-8 text-center"
          style={{
            paddingBlockEnd:
              'calc(var(--window-content-inset-bottom, 0px) + var(--chat-safe-padding, 0px) + 2rem)',
          }}
        >
          <div className="bg-primary/10 mb-6 rounded-full p-4">
            <CalendarDays className="text-primary size-12" />
          </div>
          <h1 className="text-foreground mb-2 text-2xl font-bold tracking-tight">
            Calendar
          </h1>
          <p className="text-muted-foreground mb-8 max-w-sm">
            Connect your Google Calendar to sync your meetings and see your
            daily agenda at a glance.
          </p>

          {error && (
            <div className="border-destructive/50 bg-destructive/10 text-destructive mb-4 rounded-lg border p-4 text-sm">
              {error}
            </div>
          )}

          {connectLoading ? (
            <Button size="lg" disabled className="gap-2">
              <Loader2 className="size-4 animate-spin" />
              Connecting...
            </Button>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              className="flex h-10 cursor-pointer items-center gap-3 rounded-sm border border-[#747775] bg-white px-3 font-['Roboto',sans-serif] text-sm font-medium text-[#1f1f1f] shadow-sm transition-shadow hover:shadow-md active:bg-[#f8f8f8]"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 48 48"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>Sign in with Google</span>
            </button>
          )}

          <p className="text-muted-foreground mt-6 max-w-xs text-center text-xs">
            Your calendar data is stored locally on your device.{' '}
            <a
              href="https://moldable.sh/legal/privacy#7-google-api-services"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              Privacy Policy
            </a>
          </p>
        </AppFrameContent>
      </AppShell>
    )
  }

  return (
    <AppShell title="Calendar">
      <AppHeader
        title="Calendar"
        description={format(currentMonth, 'MMMM yyyy')}
        desktop={false}
        actions={[
          {
            id: 'calendar.today',
            label: 'Today',
            icon: CalendarIcon,
            onPress: goToToday,
          },
          {
            id: 'calendar.refresh',
            label: 'Refresh',
            icon: RotateCw,
            onPress: () => void refetch(),
            placement: 'overflow',
          },
        ]}
        mobileControls={
          <div className="calendar-mobile-controls flex w-full flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={prevMonth}
                aria-label="Previous month"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                variant="ghost"
                onClick={goToToday}
                className="min-w-0 flex-1"
              >
                <span className="truncate">
                  {format(currentMonth, 'MMMM yyyy')}
                </span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={nextMonth}
                aria-label="Next month"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
            <SearchField
              value={search}
              onValueChange={setSearch}
              placeholder="Search events"
              aria-label="Search events"
              density="compact"
              className="w-full max-w-none"
            />
          </div>
        }
      />
      <DesktopOnly>
        <Toolbar
          position="top"
          density="default"
          className="calendar-toolbar relative h-14 gap-4 px-4"
        >
          {isFetching && !loading && (
            <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden">
              <div className="bg-primary/70 h-full w-1/4 animate-[cal-progress_1s_ease-in-out_infinite]" />
            </div>
          )}

          <div className="flex min-w-0 flex-1 items-center gap-2">
            <SearchField
              value={search}
              onValueChange={setSearch}
              placeholder="Search events"
              aria-label="Search events"
              density="compact"
              className="max-w-64"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={prevMonth}
              className="size-8"
              aria-label="Previous month"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <h2 className="min-w-36 text-center text-sm font-semibold tracking-tight">
              {format(currentMonth, 'MMMM yyyy')}
            </h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={nextMonth}
              className="size-8"
              aria-label="Next month"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={goToToday}
              className="ml-1 h-8 px-3 text-xs font-medium"
            >
              Today
            </Button>
          </div>

          <ToolbarActions className="flex-1 justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 cursor-pointer rounded-full p-0"
                  aria-label="Account menu"
                >
                  <Avatar size="sm" className="size-8">
                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                      {accountEmail ? initials(null, accountEmail) : 'GC'}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground text-xs font-normal">
                    Connected account
                  </span>
                  <span className="truncate text-sm font-medium">
                    {accountEmail ?? 'Google Calendar'}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() =>
                    openExternalLink('https://calendar.google.com')
                  }
                  className="cursor-pointer"
                >
                  <ExternalLink className="size-3.5" />
                  Open Google Calendar
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleDisconnect}
                  className="text-destructive focus:text-destructive cursor-pointer"
                >
                  <LogOut className="size-3.5" />
                  Disconnect
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </ToolbarActions>
        </Toolbar>
      </DesktopOnly>
      <AppFrameContent
        scrollable={false}
        chatSafe={false}
        className="flex flex-row"
      >
        {/* Agenda sidebar — the product. Borrows the meetings app's "Coming up"
          editorial language: a big serif date, a today dot, and dashed rules. */}
        <aside className="calendar-agenda border-border bg-card/30 flex min-h-0 w-72 flex-col border-r">
          <div
            className="cal-dashed-separator flex items-start gap-3 px-5 pb-4 pt-5"
            style={{ '--cal-dash-inset': '1.25rem' } as React.CSSProperties}
          >
            <span className="font-serif text-[2.75rem] leading-[0.8]">
              {format(selectedDate, 'd')}
            </span>
            <div className="pt-0.5">
              <div className="flex items-center gap-1.5">
                <span className="font-serif text-[1.7rem] leading-none">
                  {format(selectedDate, 'MMMM')}
                </span>
                {isToday(selectedDate) && (
                  <span
                    className="bg-primary size-1.5 shrink-0 rounded-full"
                    aria-hidden
                  />
                )}
              </div>
              <p className="text-muted-foreground mt-1.5 text-sm">
                {isToday(selectedDate) ? 'Today' : format(selectedDate, 'EEEE')}{' '}
                · {format(selectedDate, 'yyyy')}
              </p>
            </div>
          </div>

          <ScrollArea className="min-h-0 flex-1">
            <div className="space-y-4 px-5 pb-[calc(var(--chat-safe-padding,0px)+1.25rem)] pt-5">
              {/* All-day section, pinned at the top with no time label. */}
              {allDayEvents.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-wider">
                    All day
                  </p>
                  {allDayEvents.map((event) => {
                    const color = eventColor(event)
                    return (
                      <EventPopover
                        key={event.id}
                        event={event}
                        formatTimeRange={formatTimeRange}
                        openExternalLink={openExternalLink}
                      >
                        <button
                          type="button"
                          className="hover:bg-muted/60 flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left transition-colors"
                          style={{
                            borderLeft: `3px solid ${color ?? 'var(--primary)'}`,
                          }}
                        >
                          <span className="text-foreground flex-1 truncate text-sm font-medium">
                            {event.title}
                          </span>
                          {event.conferenceUrl && (
                            <Video className="text-muted-foreground size-3.5 shrink-0" />
                          )}
                        </button>
                      </EventPopover>
                    )
                  })}
                </div>
              )}

              {/* Timed events. */}
              {timedEvents.length === 0 && allDayEvents.length === 0 ? (
                <EmptyAgenda openExternalLink={openExternalLink} />
              ) : (
                timedEvents.length > 0 && (
                  <div className="relative space-y-3">
                    {timedEvents.map((event) => {
                      const declined = event.selfResponseStatus === 'declined'
                      const cancelled = event.status === 'cancelled'
                      const dimmed = event.isPastEvent || declined
                      const color = eventColor(event)
                      return (
                        <EventPopover
                          key={event.id}
                          event={event}
                          formatTimeRange={formatTimeRange}
                          openExternalLink={openExternalLink}
                        >
                          <button
                            type="button"
                            className={cn(
                              'group flex w-full gap-3 rounded-md px-1 py-1 text-left transition-colors',
                              'hover:bg-muted/50',
                              dimmed && 'opacity-60',
                            )}
                          >
                            <div className="flex w-14 shrink-0 flex-col pt-0.5">
                              <span
                                className={cn(
                                  'text-xs font-semibold tabular-nums',
                                  event.isPastEvent
                                    ? 'text-muted-foreground'
                                    : 'text-primary',
                                )}
                              >
                                {format(parseISO(event.start), 'h:mm')}
                              </span>
                              <span className="text-muted-foreground text-[11px] uppercase tabular-nums">
                                {format(parseISO(event.start), 'aa')}
                              </span>
                            </div>
                            <div
                              className="mt-1 w-0.5 shrink-0 self-stretch rounded-full"
                              style={{
                                backgroundColor: color ?? 'var(--primary)',
                              }}
                            />
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-start gap-1.5">
                                <span
                                  className={cn(
                                    'flex-1 text-sm font-medium leading-snug',
                                    (cancelled || declined) &&
                                      'decoration-muted-foreground/40 line-through',
                                  )}
                                >
                                  {event.title}
                                </span>
                                {event.conferenceUrl && (
                                  <Video className="text-muted-foreground mt-0.5 size-3.5 shrink-0" />
                                )}
                              </div>
                              <p className="text-muted-foreground text-xs tabular-nums">
                                {format(parseISO(event.start), 'h:mm')} –{' '}
                                {format(parseISO(event.end), 'h:mm aa')}
                              </p>
                              {event.location && (
                                <div className="text-muted-foreground flex items-center gap-1 text-xs">
                                  <MapPin className="size-3 shrink-0" />
                                  <span className="truncate">
                                    {event.location}
                                  </span>
                                </div>
                              )}
                              {event.attendees &&
                                event.attendees.length > 1 && (
                                  <div className="text-muted-foreground flex items-center gap-1 text-xs">
                                    <Users className="size-3 shrink-0" />
                                    <span>{event.attendees.length} guests</span>
                                  </div>
                                )}
                            </div>
                          </button>
                        </EventPopover>
                      )
                    })}
                  </div>
                )
              )}
            </div>
          </ScrollArea>
        </aside>

        {/* Grid column */}
        <div className="calendar-grid-column flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Error banner — honest failure state with retry. */}
          {showErrorBanner && (
            <div className="border-destructive/50 bg-destructive/10 text-destructive flex items-center gap-3 border-b px-4 py-2.5 text-sm">
              <AlertCircle className="size-4 shrink-0" />
              <span className="flex-1">
                Couldn’t load your calendar. Check your connection and try
                again.
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setErrorDismissed(true)
                  refetch()
                }}
                className="border-destructive/40 text-destructive hover:bg-destructive/10 h-7 gap-1.5 px-2.5 text-xs"
              >
                <RotateCw className="size-3" />
                Retry
              </Button>
              <IconButton
                label="Dismiss calendar error"
                tooltip
                size="xs"
                variant="ghost"
                onClick={() => setErrorDismissed(true)}
              >
                <X className="size-4" />
              </IconButton>
            </div>
          )}

          <main className="flex flex-1 flex-col overflow-hidden">
            {/* Weekday header */}
            <div className="border-border bg-muted/20 grid grid-cols-7 border-b">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="text-muted-foreground py-2 text-center text-[11px] font-semibold uppercase tracking-widest"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Grid */}
            <div className="relative flex-1 overflow-auto">
              <div
                tabIndex={0}
                role="grid"
                aria-label="Month calendar — use arrow keys to change month"
                key={animKey}
                data-dir={slideDir ?? undefined}
                onKeyDown={handleGridKeyDown}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="cal-grid-anim grid min-h-full select-none auto-rows-fr grid-cols-7 pb-[var(--chat-safe-padding)] outline-none"
              >
                {calendarDays.map((day) => {
                  const dayEvents = dayEventsFor(day)
                  const isSelected = isSameDay(day, selectedDate)
                  const isCurrentMonth = isSameMonth(day, currentMonth)
                  const today = isToday(day)

                  return (
                    <button
                      type="button"
                      key={day.toISOString()}
                      role="gridcell"
                      aria-selected={isSelected}
                      onClick={() => selectDate(day)}
                      className={cn(
                        'border-border hover:bg-muted/40 group relative flex min-h-[100px] flex-col border-b border-r p-2 text-left transition-colors focus:outline-none',
                        !isCurrentMonth &&
                          'bg-muted/5 text-muted-foreground/40',
                        isSelected &&
                          'bg-primary/[0.07] ring-primary z-10 ring-2 ring-inset',
                      )}
                    >
                      <span
                        className={cn(
                          'inline-flex size-7 items-center justify-center rounded-full text-sm font-medium transition-colors',
                          today
                            ? 'bg-primary text-primary-foreground'
                            : isSelected
                              ? 'ring-primary text-primary font-semibold ring-2'
                              : isCurrentMonth
                                ? 'text-foreground'
                                : 'text-muted-foreground/30',
                        )}
                      >
                        {format(day, 'd')}
                      </span>

                      <div className="mt-1.5 w-full flex-1 space-y-1 overflow-hidden">
                        {dayEvents.slice(0, 4).map((event) => {
                          const color = eventColor(event)

                          // All-day: subtle full-width colored bar (not a loud fill).
                          if (event.isAllDay) {
                            return (
                              <EventPopover
                                key={event.id}
                                event={event}
                                formatTimeRange={formatTimeRange}
                                openExternalLink={openExternalLink}
                              >
                                <div
                                  className="flex cursor-pointer items-center gap-1 truncate rounded-[3px] px-1.5 py-0.5 text-[11px] font-medium"
                                  style={{
                                    backgroundColor: color
                                      ? `${color}22`
                                      : 'var(--muted)',
                                    color: color ?? undefined,
                                    borderLeft: `3px solid ${color ?? 'var(--primary)'}`,
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {event.conferenceUrl && (
                                    <Video className="size-2.5 shrink-0" />
                                  )}
                                  <span className="truncate">
                                    {event.title}
                                  </span>
                                </div>
                              </EventPopover>
                            )
                          }

                          return (
                            <EventPopover
                              key={event.id}
                              event={event}
                              formatTimeRange={formatTimeRange}
                              openExternalLink={openExternalLink}
                            >
                              <div
                                className={cn(
                                  'flex cursor-pointer items-center gap-1.5 truncate rounded-[3px] px-1.5 py-0.5 text-[11px] transition-colors',
                                  event.isPastEvent && 'opacity-55',
                                  !color && 'hover:bg-muted/60',
                                )}
                                style={{
                                  backgroundColor: color
                                    ? `${color}1f`
                                    : undefined,
                                  color: color ?? undefined,
                                  borderLeft: color
                                    ? `2px solid ${color}`
                                    : undefined,
                                }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                {!color && (
                                  <div
                                    className={cn(
                                      'size-1.5 shrink-0 rounded-full',
                                      event.isPastEvent
                                        ? 'bg-muted-foreground'
                                        : 'bg-primary',
                                    )}
                                  />
                                )}
                                {event.conferenceUrl && (
                                  <Video className="size-2.5 shrink-0" />
                                )}
                                <span
                                  className={cn(
                                    'truncate',
                                    event.status === 'cancelled' &&
                                      'line-through',
                                  )}
                                >
                                  {event.title}
                                </span>
                              </div>
                            </EventPopover>
                          )
                        })}
                        {dayEvents.length > 4 && (
                          <div className="text-muted-foreground/70 pl-1 text-[11px] font-medium">
                            +{dayEvents.length - 4} more
                          </div>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </main>
        </div>
      </AppFrameContent>
    </AppShell>
  )
}

// ── Event popover ──────────────────────────────────────────────────────────

function EventPopover({
  event,
  formatTimeRange,
  openExternalLink,
  children,
}: {
  event: CalendarEvent
  formatTimeRange: (start: string, end: string) => string
  openExternalLink: (url: string) => void
  children: React.ReactNode
}) {
  const { workspaceId, fetchWithWorkspace } = useWorkspace()
  const queryClient = useQueryClient()
  const [optimisticRsvp, setOptimisticRsvp] = useState<ResponseStatus | null>(
    null,
  )

  const rsvp = useMutation({
    mutationFn: async (responseStatus: ResponseStatus) => {
      const res = await fetchWithWorkspace('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          responseStatus,
        }),
      })
      if (!res.ok) throw new Error('Failed to update RSVP')
      const data = await res.json()
      if (!data.ok)
        throw new Error(data.error?.message ?? 'Failed to update RSVP')
      return responseStatus
    },
    onMutate: (responseStatus) => setOptimisticRsvp(responseStatus),
    onError: () => setOptimisticRsvp(null),
    onSettled: () => {
      setOptimisticRsvp(null)
      queryClient.invalidateQueries({ queryKey: ['events', workspaceId] })
    },
  })

  const currentRsvp = (optimisticRsvp ??
    event.selfResponseStatus ??
    null) as ResponseStatus | null

  const attendees = event.attendees ?? []
  const accepted = attendees.filter(
    (a) => a.responseStatus === 'accepted',
  ).length
  const declined = attendees.filter(
    (a) => a.responseStatus === 'declined',
  ).length
  const canRsvp = attendees.some((a) => a.self)
  const color = eventColor(event)

  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        className="border-border/60 w-80 overflow-hidden p-0 shadow-xl"
        align="start"
      >
        <ScrollArea className="max-h-[26rem]">
          <div className="space-y-3 p-4">
            {/* Title + time */}
            <div>
              <div className="flex items-start gap-2">
                <span
                  className="mt-1 size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: color ?? 'var(--primary)' }}
                />
                <h4 className="text-foreground flex-1 text-sm font-semibold leading-tight">
                  {event.title}
                </h4>
              </div>
              <div className="text-muted-foreground mt-2 flex items-center gap-1.5 text-xs">
                <CalendarIcon className="size-3.5 shrink-0" />
                <span>{format(parseEventDay(event), 'EEEE, MMMM d')}</span>
              </div>
              <div className="text-foreground mt-1 flex items-center gap-1.5 text-xs font-medium">
                <Clock className="size-3.5 shrink-0" />
                <span>
                  {event.isAllDay
                    ? 'All day'
                    : formatTimeRange(event.start, event.end)}
                </span>
              </div>
            </div>

            {/* Join — the richest action, first. */}
            {event.conferenceUrl && (
              <Button
                size="sm"
                className="h-9 w-full cursor-pointer gap-2"
                onClick={() => openExternalLink(event.conferenceUrl!)}
              >
                <Video className="size-4" />
                Join {event.conferenceProvider ?? 'video call'}
              </Button>
            )}

            {/* RSVP */}
            {canRsvp && (
              <div className="space-y-1.5">
                <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-wider">
                  Your response
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <RsvpButton
                    label="Yes"
                    icon={<Check className="size-3.5" />}
                    active={currentRsvp === 'accepted'}
                    activeClass="border-success/40 bg-success/10 text-success"
                    disabled={rsvp.isPending}
                    onClick={() => rsvp.mutate('accepted')}
                  />
                  <RsvpButton
                    label="Maybe"
                    icon={<HelpCircle className="size-3.5" />}
                    active={currentRsvp === 'tentative'}
                    activeClass="border-warning/40 bg-warning/10 text-warning-foreground"
                    disabled={rsvp.isPending}
                    onClick={() => rsvp.mutate('tentative')}
                  />
                  <RsvpButton
                    label="No"
                    icon={<X className="size-3.5" />}
                    active={currentRsvp === 'declined'}
                    activeClass="border-destructive/60 bg-destructive/10 text-destructive"
                    disabled={rsvp.isPending}
                    onClick={() => rsvp.mutate('declined')}
                  />
                </div>
              </div>
            )}

            {/* Attendees */}
            {attendees.length > 0 && (
              <div className="border-border/60 space-y-2 border-t pt-3">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium">
                    <Users className="size-3.5" />
                    {attendees.length}{' '}
                    {attendees.length === 1 ? 'guest' : 'guests'}
                  </p>
                  <p className="text-muted-foreground text-[11px] tabular-nums">
                    {accepted} yes · {declined} no
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {attendees.slice(0, 6).map((attendee, i) => (
                    <Avatar
                      key={attendee.email ?? i}
                      size="sm"
                      className="ring-background size-6 ring-1"
                      title={attendeeName(attendee)}
                    >
                      <AvatarFallback
                        className={cn(
                          'text-[9px] font-semibold',
                          attendee.responseStatus === 'accepted'
                            ? 'bg-success/15 text-success'
                            : attendee.responseStatus === 'declined'
                              ? 'bg-destructive/15 text-destructive'
                              : 'bg-muted text-muted-foreground',
                        )}
                      >
                        {initials(attendee.displayName, attendee.email)}
                      </AvatarFallback>
                    </Avatar>
                  ))}
                  {attendees.length > 6 && (
                    <span className="text-muted-foreground text-[11px]">
                      +{attendees.length - 6}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Location + link */}
            {(event.location || event.link) && (
              <div className="border-border/60 space-y-1.5 border-t pt-3">
                {event.location && (
                  <div className="text-muted-foreground flex items-start gap-2 text-xs">
                    <MapPin className="mt-0.5 size-3.5 shrink-0" />
                    <span>{event.location}</span>
                  </div>
                )}
                {event.link && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-primary hover:bg-primary/5 -ml-2 h-8 w-full cursor-pointer justify-start gap-2 px-2 text-xs"
                    onClick={() => openExternalLink(event.link!)}
                  >
                    <LinkIcon className="size-3.5" />
                    View in Google Calendar
                  </Button>
                )}
              </div>
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}

function RsvpButton({
  label,
  icon,
  active,
  activeClass,
  disabled,
  onClick,
}: {
  label: string
  icon: React.ReactNode
  active: boolean
  activeClass: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'h-8 cursor-pointer gap-1 text-xs',
        active ? activeClass : 'text-muted-foreground hover:bg-muted/50',
      )}
    >
      {icon}
      {label}
    </Button>
  )
}

// ── Empty + loading states ───────────────────────────────────────────────────

function EmptyAgenda({
  openExternalLink,
}: {
  openExternalLink: (url: string) => void
}) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <div className="bg-muted/60 mb-3 rounded-full p-3">
        <CalendarDays className="text-muted-foreground size-6" />
      </div>
      <p className="text-foreground text-sm font-medium">
        Nothing on the calendar
      </p>
      <p className="text-muted-foreground mt-0.5 text-xs">
        Enjoy the open day.
      </p>
      <Button
        variant="ghost"
        size="sm"
        onClick={() =>
          openExternalLink('https://calendar.google.com/calendar/r/eventedit')
        }
        className="text-primary hover:bg-primary/5 mt-3 h-7 gap-1.5 px-2 text-xs"
      >
        <ExternalLink className="size-3.5" />
        Add event
      </Button>
    </div>
  )
}

function CalendarLoadingScreen() {
  return (
    <AppShell title="Calendar">
      <DesktopOnly>
        <Toolbar
          position="top"
          density="default"
          className="calendar-toolbar h-14 justify-between px-4"
        />
      </DesktopOnly>
      <AppFrameContent scrollable={false} chatSafe={false} className="flex">
        <MoldableLoadingScreen label="Loading calendar" />
      </AppFrameContent>
    </AppShell>
  )
}
