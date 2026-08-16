import { useQueryClient } from '@tanstack/react-query'
import {
  FileText,
  Loader2,
  LogOut,
  PenLine,
  RefreshCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  type AppCommand,
  AppHeader,
  Button,
  DesktopOnly,
  Input,
  MoldableLoadingScreen,
  Toolbar,
  ToolbarActions,
  ToolbarContent,
  ToolbarDescription,
  ToolbarTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
  popMoldableNavigation,
  pushMoldableNavigation,
  resetMoldableNavigation,
  useMoldableNavigationPop,
  useWorkspace,
} from '@moldable-ai/ui'
import { folders } from './lib/folders'
import { emptyComposer, replyComposer, senderName } from './lib/mail-format'
import {
  useActionSuggestions,
  useConnectGmail,
  useDeleteMailDraft,
  useDisconnectGmail,
  useGenerateMailSearchQuery,
  useLabels,
  useMailContacts,
  useMailDrafts,
  useMailMessage,
  useMailMessages,
  useMailStatus,
  useMailThread,
  useMessageAction,
  useRecordActionSuggestionSignal,
  useRetriageActionSuggestions,
  useSaveMailDraft,
  useSendMail,
  useUnsubscribeAndArchive,
  useUpdateMessageLabels,
  useWarmMailFolders,
} from './hooks/use-mail'
import { useMailKeyboard } from './hooks/use-mail-keyboard'
import { ActionSuggestionsPanel } from './components/action-suggestions-panel'
import { Composer } from './components/composer'
import { ConnectScreen } from './components/connect-screen'
import {
  BulkEmailActionDock,
  EmailActionDock,
} from './components/email-action-dock'
import { EmailView } from './components/email-view'
import { InboxView } from './components/inbox-view'
import type {
  ComposerState,
  GeneratedMailSearchQuery,
  MailActionSuggestion,
  MailDraft,
  MailMessageDetail,
  MailMessageSummary,
  MessageAction,
} from './types'

const DRAFT_FOLDER_ID = 'DRAFTS'
const READER_CLOSE_ANIMATION_MS = 110

type MailUiIntent = {
  id: string
  view: 'inbox' | 'message'
  entityId?: string
  createdAt: string
}

type AppApiChangedMessage = {
  type: 'moldable:app-api-changed'
  workspaceId?: string
  callerAppId?: string
  targetAppId?: string
  method?: string
  scopes?: string[]
}

function collapseMessagesIntoThreads(messages: MailMessageSummary[]) {
  const groups = new Map<string, MailMessageSummary[]>()
  for (const message of messages) {
    const key = message.threadId || message.id
    const group = groups.get(key)
    if (group) {
      group.push(message)
    } else {
      groups.set(key, [message])
    }
  }

  return [...groups.values()]
    .map((group) => {
      if (group.length === 1) return group[0]!

      const latest = [...group].sort(
        (a, b) => b.internalDate - a.internalDate,
      )[0]!
      const labelIds = new Set<string>()
      const participants: string[] = []
      const seenParticipants = new Set<string>()

      for (const message of group) {
        for (const labelId of message.labelIds) labelIds.add(labelId)
        const participant = senderName(message.from)
        if (participant && !seenParticipants.has(participant)) {
          seenParticipants.add(participant)
          participants.push(participant)
        }
      }

      return {
        ...latest,
        labelIds: [...labelIds],
        unread: group.some((message) => message.unread),
        starred: group.some((message) => message.starred),
        important: group.some((message) => message.important),
        threadMessageCount: group.length,
        threadUnreadCount: group.filter((message) => message.unread).length,
        threadParticipants: participants,
      }
    })
    .sort((a, b) => b.internalDate - a.internalDate)
}

function currentHistoryState() {
  return window.history.state && typeof window.history.state === 'object'
    ? { ...(window.history.state as Record<string, unknown>) }
    : {}
}

function commandAction(command: string) {
  return {
    type: 'message' as const,
    command,
    payload: { command },
  }
}

const MAIL_BASE_COMMANDS = [
  {
    id: 'mail.compose',
    label: 'Compose email',
    description: 'Start a new message',
    icon: 'pen-line',
    group: 'Mail',
    action: commandAction('mail.compose'),
  },
  {
    id: 'mail.search',
    label: 'Search mail',
    description: 'Focus the mail search field',
    icon: 'search',
    group: 'Mail',
    action: commandAction('mail.search'),
  },
  {
    id: 'mail.refresh',
    label: 'Refresh mail',
    description: 'Fetch the latest messages',
    icon: 'refresh-cw',
    group: 'Mail',
    action: commandAction('mail.refresh'),
  },
  {
    id: 'mail.open-inbox',
    label: 'Open Inbox',
    icon: 'folder',
    group: 'Folders',
    action: commandAction('mail.open-inbox'),
  },
  {
    id: 'mail.open-sent',
    label: 'Open Sent',
    icon: 'send',
    group: 'Folders',
    action: commandAction('mail.open-sent'),
  },
  {
    id: 'mail.open-all',
    label: 'Open All Mail',
    icon: 'archive',
    group: 'Folders',
    action: commandAction('mail.open-all'),
  },
  {
    id: 'mail.open-spam',
    label: 'Open Spam',
    icon: 'ban',
    group: 'Folders',
    action: commandAction('mail.open-spam'),
  },
  {
    id: 'mail.open-trash',
    label: 'Open Trash',
    icon: 'trash-2',
    group: 'Folders',
    action: commandAction('mail.open-trash'),
  },
] satisfies AppCommand[]

const MAIL_DRAFTS_COMMAND = {
  id: 'mail.open-drafts',
  label: 'Open Drafts',
  description: 'Show saved local drafts',
  icon: 'file-text',
  group: 'Folders',
  action: commandAction('mail.open-drafts'),
} satisfies AppCommand

const MAIL_SNOOZED_COMMAND = {
  id: 'mail.open-snoozed',
  label: 'Open Snoozed',
  description: 'Show snoozed messages',
  icon: 'clock',
  group: 'Folders',
  action: commandAction('mail.open-snoozed'),
} satisfies AppCommand

const MAIL_DETAIL_COMMANDS = [
  {
    id: 'mail.reply',
    label: 'Reply to email',
    description: 'Reply to the open email',
    icon: 'reply',
    group: 'Email Actions',
    action: commandAction('mail.reply'),
  },
  {
    id: 'mail.archive',
    label: 'Archive email',
    description: 'Archive the open email',
    icon: 'archive',
    group: 'Email Actions',
    action: commandAction('mail.archive'),
  },
  {
    id: 'mail.trash',
    label: 'Move email to trash',
    description: 'Move the open email to Trash',
    icon: 'trash-2',
    group: 'Email Actions',
    action: commandAction('mail.trash'),
  },
  {
    id: 'mail.spam',
    label: 'Mark email as spam',
    description: 'Move the open email to Spam',
    icon: 'ban',
    group: 'Email Actions',
    action: commandAction('mail.spam'),
  },
  {
    id: 'mail.toggle-read',
    label: 'Mark email read or unread',
    description: 'Toggle read state for the open email',
    icon: 'mail',
    group: 'Email Actions',
    action: commandAction('mail.toggle-read'),
  },
  {
    id: 'mail.toggle-star',
    label: 'Star or unstar email',
    description: 'Toggle starred state for the open email',
    icon: 'star',
    group: 'Email Actions',
    action: commandAction('mail.toggle-star'),
  },
  {
    id: 'mail.toggle-important',
    label: 'Mark email important or not important',
    description: 'Toggle important state for the open email',
    icon: 'sparkles',
    group: 'Email Actions',
    action: commandAction('mail.toggle-important'),
  },
  {
    id: 'mail.add-label',
    label: 'Add label to email',
    description: 'Open the label picker for the open email',
    icon: 'tag',
    group: 'Email Actions',
    action: commandAction('mail.add-label'),
  },
] satisfies AppCommand[]

function hasDraftContent(composer: ComposerState) {
  if (composer.body.trim()) return true
  if (composer.mode === 'reply') {
    return Boolean(composer.cc.trim() || composer.bcc.trim())
  }
  return Boolean(
    composer.to.trim() ||
      composer.cc.trim() ||
      composer.bcc.trim() ||
      composer.subject.trim(),
  )
}

function draftToMessage(draft: MailDraft): MailMessageSummary {
  const subject = draft.composer.subject.trim() || '(No subject)'
  const recipient = draft.composer.to.trim()
  const snippet =
    draft.composer.body.trim() || (recipient ? `To ${recipient}` : '')

  return {
    id: `draft:${draft.id}`,
    threadId: draft.composer.threadId ?? draft.id,
    from: 'Draft',
    to: recipient,
    subject,
    date: new Date(draft.updatedAt).toISOString(),
    snippet,
    labelIds: [DRAFT_FOLDER_ID],
    unread: false,
    starred: false,
    important: false,
    internalDate: draft.updatedAt,
    bodyText: draft.composer.body,
    bodyHtmlText: draft.composer.body,
    bodyCached: true,
    attachments: [],
  }
}

export function App() {
  const queryClient = useQueryClient()
  const { workspaceId, fetchWithWorkspace } = useWorkspace()
  const connectGmail = useConnectGmail()
  const disconnectGmail = useDisconnectGmail()
  const generateSearchQuery = useGenerateMailSearchQuery()
  const [folderId, setFolderId] = useState('INBOX')
  const [inboxMode, setInboxMode] = useState<'triaged' | 'inbox'>('triaged')
  const [searchInput, setSearchInput] = useState('')
  const [query, setQuery] = useState('')
  const [generatedSearch, setGeneratedSearch] =
    useState<GeneratedMailSearchQuery | null>(null)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedBulkIds, setSelectedBulkIds] = useState<Set<string>>(
    () => new Set(),
  )
  const [composer, setComposer] = useState<ComposerState | null>(null)
  const [contactSearch, setContactSearch] = useState('')
  const [draftClosePromptOpen, setDraftClosePromptOpen] = useState(false)
  const [readerClosing, setReaderClosing] = useState(false)
  const [pendingUiIntent, setPendingUiIntent] = useState<MailUiIntent | null>(
    null,
  )
  const seenUiIntentIds = useRef<Set<string>>(new Set())
  const selectedIdRef = useRef<string | null>(null)
  const readerNavigationIdRef = useRef<string | null>(null)
  const readerHistoryOpenRef = useRef(false)
  const readerClosingRef = useRef(false)
  const readerCloseTimerRef = useRef<number | null>(null)
  const searchRequestIdRef = useRef(0)

  const statusQuery = useMailStatus()
  const showingDrafts = folderId === DRAFT_FOLDER_ID
  const showingSnoozed = folderId === 'SNOOZED'
  const messagesQuery = useMailMessages({
    folderId: showingDrafts ? 'INBOX' : folderId,
    query,
    enabled: statusQuery.data?.authenticated === true && !showingDrafts,
  })
  const refetchMessages = messagesQuery.refetch
  const snoozedQuery = useMailMessages({
    folderId: 'SNOOZED',
    query: '',
    enabled: statusQuery.data?.authenticated === true && !showingSnoozed,
  })
  const inboxUnreadQuery = useMailMessages({
    folderId: 'INBOX',
    query: 'is:unread',
    enabled: statusQuery.data?.authenticated === true,
  })
  const draftsQuery = useMailDrafts({
    enabled: statusQuery.data?.authenticated === true,
  })
  const drafts = useMemo(() => draftsQuery.data ?? [], [draftsQuery.data])
  const snoozedCount =
    (showingSnoozed ? messagesQuery.data : snoozedQuery.data)
      ?.resultSizeEstimate ?? 0
  const draftMessages = useMemo(
    () => drafts.map((draft) => draftToMessage(draft)),
    [drafts],
  )
  const inboxMessages = useMemo(
    () => collapseMessagesIntoThreads(messagesQuery.data?.messages ?? []),
    [messagesQuery.data?.messages],
  )
  const messages = useMemo(
    () => (showingDrafts ? draftMessages : inboxMessages),
    [draftMessages, inboxMessages, showingDrafts],
  )
  const selectedMessage = useMemo(
    () => messages.find((message) => message.id === selectedId),
    [messages, selectedId],
  )
  const selectedIndex = selectedId
    ? messages.findIndex((message) => message.id === selectedId)
    : -1
  const previousMessage =
    selectedIndex > 0 ? messages[selectedIndex - 1] : undefined
  const nextMessage =
    selectedIndex >= 0 && selectedIndex < messages.length - 1
      ? messages[selectedIndex + 1]
      : undefined
  const readerOpen = Boolean(selectedId && selectedMessage)
  const bulkSelectionActive = selectedBulkIds.size > 0
  useEffect(() => {
    selectedIdRef.current = selectedId
  }, [selectedId])

  useEffect(() => {
    if (!composer) setContactSearch('')
  }, [composer])

  const messageQuery = useMailMessage({
    selectedId,
    enabled: statusQuery.data?.authenticated === true,
  })
  const threadQuery = useMailThread({
    threadId:
      selectedMessage && !showingDrafts ? selectedMessage.threadId : null,
    enabled: statusQuery.data?.authenticated === true,
  })
  const contactsQuery = useMailContacts({
    enabled: statusQuery.data?.authenticated === true,
    query: contactSearch,
  })
  const labelsQuery = useLabels(statusQuery.data?.authenticated === true)
  useWarmMailFolders({
    enabled: statusQuery.data?.authenticated === true,
  })
  const actionSuggestionsQuery = useActionSuggestions({
    messages,
    labels: labelsQuery.data ?? [],
    account: statusQuery.data?.profile?.emailAddress ?? null,
    enabled:
      statusQuery.data?.authenticated === true &&
      folderId === 'INBOX' &&
      !query &&
      !showingDrafts,
  })
  const recordActionSuggestionSignal = useRecordActionSuggestionSignal()
  const retriageActionSuggestions = useRetriageActionSuggestions()
  const saveDraftMutation = useSaveMailDraft()
  const deleteDraftMutation = useDeleteMailDraft()
  const updateLabelsMutation = useUpdateMessageLabels()

  const replaceReaderHistoryWithInbox = useCallback(() => {
    if (window.history.state?.mailView !== 'message') return

    const state = currentHistoryState()
    delete state.mailView
    delete state.mailMessageId
    window.history.replaceState(state, '')
  }, [])

  const cancelReaderCloseAnimation = useCallback(() => {
    if (readerCloseTimerRef.current !== null) {
      window.clearTimeout(readerCloseTimerRef.current)
      readerCloseTimerRef.current = null
    }
    readerClosingRef.current = false
    setReaderClosing(false)
  }, [])

  const animateReaderClose = useCallback(() => {
    if (!selectedIdRef.current) return

    if (readerCloseTimerRef.current !== null) {
      window.clearTimeout(readerCloseTimerRef.current)
    }

    readerHistoryOpenRef.current = false
    readerClosingRef.current = true
    setReaderClosing(true)
    readerCloseTimerRef.current = window.setTimeout(() => {
      readerCloseTimerRef.current = null
      readerClosingRef.current = false
      setReaderClosing(false)
      setSelectedId(null)
    }, READER_CLOSE_ANIMATION_MS)
  }, [])

  const openReaderMessage = useCallback(
    (id: string) => {
      cancelReaderCloseAnimation()
      const state = currentHistoryState()
      const nextState = {
        ...state,
        mailView: 'message',
        mailMessageId: id,
      }

      if (readerHistoryOpenRef.current) {
        window.history.replaceState(nextState, '')
      } else {
        window.history.pushState(nextState, '')
        readerHistoryOpenRef.current = true
        const navigationId = `message:${id}`
        readerNavigationIdRef.current = pushMoldableNavigation({
          id: navigationId,
          title:
            messages.find((message) => message.id === id)?.subject || 'Email',
        })
      }
      setSelectedId(id)
    },
    [cancelReaderCloseAnimation, messages],
  )

  const replaceReaderMessage = useCallback(
    (id: string) => {
      cancelReaderCloseAnimation()
      const state = currentHistoryState()
      window.history.replaceState(
        {
          ...state,
          mailView: 'message',
          mailMessageId: id,
        },
        '',
      )
      readerHistoryOpenRef.current = true
      setSelectedId(id)
    },
    [cancelReaderCloseAnimation],
  )

  const dismissReader = useCallback(
    (sync: 'pop' | 'none' = 'pop') => {
      const navigationId = readerNavigationIdRef.current
      cancelReaderCloseAnimation()
      readerNavigationIdRef.current = null
      readerHistoryOpenRef.current = false
      replaceReaderHistoryWithInbox()
      setSelectedId(null)
      if (sync === 'pop' && navigationId) {
        popMoldableNavigation(navigationId)
      }
    },
    [cancelReaderCloseAnimation, replaceReaderHistoryWithInbox],
  )

  const closeReader = useCallback(
    (sync: 'pop' | 'none' = 'pop') => {
      const navigationId = readerNavigationIdRef.current
      readerNavigationIdRef.current = null
      readerHistoryOpenRef.current = false
      replaceReaderHistoryWithInbox()
      animateReaderClose()
      if (sync === 'pop' && navigationId) {
        popMoldableNavigation(navigationId)
      }
    },
    [animateReaderClose, replaceReaderHistoryWithInbox],
  )

  const refreshUiIntent = useCallback(async () => {
    try {
      const response = await fetchWithWorkspace('/api/moldable/ui-intent')
      if (!response.ok) return
      const intent = (await response.json()) as MailUiIntent | null
      if (!intent?.id || seenUiIntentIds.current.has(intent.id)) return
      setPendingUiIntent(intent)
    } catch {
      // Best-effort; the next host event retries the single-slot intent.
    }
  }, [fetchWithWorkspace])

  useEffect(() => {
    void refreshUiIntent()
  }, [refreshUiIntent])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as AppApiChangedMessage | null
      if (data?.type !== 'moldable:app-api-changed') return
      if (data.targetAppId !== 'mail') return
      if (data.workspaceId && data.workspaceId !== workspaceId) return

      const touched = new Set([data.method, ...(data.scopes ?? [])])
      if (
        [...touched].some(
          (method) =>
            method?.startsWith('mail.messages.') ||
            method?.startsWith('mail.messages.'),
        )
      ) {
        void queryClient.invalidateQueries({
          queryKey: ['mail-messages', workspaceId],
        })
        void queryClient.invalidateQueries({
          queryKey: ['mail-message', workspaceId],
        })
        void queryClient.invalidateQueries({
          queryKey: ['mail-thread', workspaceId],
        })
      }
      if ([...touched].some((method) => method?.startsWith('mail.drafts.'))) {
        void queryClient.invalidateQueries({
          queryKey: ['mail-drafts', workspaceId],
        })
      }
      void refreshUiIntent()
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [queryClient, refreshUiIntent, workspaceId])

  useEffect(() => {
    if (!pendingUiIntent) return
    if (pendingUiIntent.view === 'message') {
      const id = pendingUiIntent.entityId
      if (!id) return
      if (!messages.some((message) => message.id === id)) {
        if (folderId !== 'all' || query) {
          setFolderId('all')
          setInboxMode('inbox')
          setQuery('')
        }
        void queryClient.invalidateQueries({
          queryKey: ['mail-messages', workspaceId],
        })
        return
      }
      openReaderMessage(id)
    } else {
      setFolderId('INBOX')
      setInboxMode('inbox')
      setQuery('')
      dismissReader('none')
    }

    const intentId = pendingUiIntent.id
    seenUiIntentIds.current.add(intentId)
    setPendingUiIntent(null)
    void fetchWithWorkspace(
      `/api/moldable/ui-intent?id=${encodeURIComponent(intentId)}`,
      { method: 'DELETE' },
    )
  }, [
    dismissReader,
    fetchWithWorkspace,
    folderId,
    messages,
    openReaderMessage,
    pendingUiIntent,
    query,
    queryClient,
    workspaceId,
  ])

  const actionMutation = useMessageAction({
    onRemoveCurrent: dismissReader,
  })
  const unsubscribeArchiveMutation = useUnsubscribeAndArchive({
    onRemoveCurrent: dismissReader,
  })
  const sendMutation = useSendMail()

  const runAction = useCallback(
    (id: string, action: MessageAction, until?: number) =>
      actionMutation.mutate({ id, action, until }),
    [actionMutation],
  )

  const runActionAsync = useCallback(
    (id: string, action: MessageAction, until?: number) =>
      actionMutation.mutateAsync({ id, action, until }),
    [actionMutation],
  )

  const openComposer = useCallback((nextComposer: ComposerState) => {
    setComposer(nextComposer)
  }, [])

  const closeComposer = useCallback((_sync: 'pop' | 'none' = 'pop') => {
    setComposer(null)
    setDraftClosePromptOpen(false)
  }, [])

  const openReply = useCallback(
    (message: MailMessageDetail) => openComposer(replyComposer(message)),
    [openComposer],
  )

  const handleReplyFromRow = useCallback(
    async (id: string) => {
      try {
        const detail = await queryClient.fetchQuery<MailMessageDetail>({
          queryKey: ['mail-message', workspaceId, id],
          queryFn: async () => {
            const res = await fetchWithWorkspace(`/api/messages/${id}`)
            if (!res.ok) throw new Error('Failed to load message')
            const data = (await res.json()) as { message: MailMessageDetail }
            return data.message
          },
          staleTime: 30_000,
        })
        openReply(detail)
      } catch (error) {
        console.warn('Failed to load message for reply:', error)
      }
    },
    [fetchWithWorkspace, openReply, queryClient, workspaceId],
  )

  const handleSelectMessage = useCallback(
    (id: string | null) => {
      if (bulkSelectionActive && id && !showingDrafts) {
        setSelectedBulkIds((current) => {
          const next = new Set(current)
          if (next.has(id)) {
            next.delete(id)
          } else {
            next.add(id)
          }
          return next
        })
        return
      }

      if (showingDrafts && id?.startsWith('draft:')) {
        const draft = drafts.find((item) => `draft:${item.id}` === id)
        if (draft) openComposer(draft.composer)
        dismissReader()
        return
      }

      if (id) {
        openReaderMessage(id)
      } else {
        closeReader()
      }
    },
    [
      bulkSelectionActive,
      closeReader,
      dismissReader,
      drafts,
      openComposer,
      openReaderMessage,
      showingDrafts,
    ],
  )

  const toggleBulkSelected = useCallback((id: string) => {
    setSelectedBulkIds((current) => {
      const next = new Set(current)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  const clearBulkSelection = useCallback(() => {
    setSelectedBulkIds(new Set())
  }, [])

  const runBulkAction = useCallback(
    (action: MessageAction, until?: number) => {
      const ids = [...selectedBulkIds]
      setSelectedBulkIds(new Set())
      for (const id of ids) runAction(id, action, until)
    },
    [runAction, selectedBulkIds],
  )

  const runBulkArchiveWithLabel = useCallback(
    (labelId: string) => {
      const ids = [...selectedBulkIds]
      setSelectedBulkIds(new Set())
      for (const id of ids) {
        updateLabelsMutation.mutate({
          id,
          addLabelIds: [labelId],
          removeLabelIds: ['INBOX', 'SNOOZED'],
        })
      }
    },
    [selectedBulkIds, updateLabelsMutation],
  )

  const approveActionSuggestion = useCallback(
    async (suggestion: MailActionSuggestion) => {
      switch (suggestion.groupId) {
        case 'archive':
          await runActionAsync(suggestion.messageId, 'archive')
          break
        case 'label-archive':
          if (!suggestion.suggestedLabelId) return
          await updateLabelsMutation.mutateAsync({
            id: suggestion.messageId,
            addLabelIds: [suggestion.suggestedLabelId],
            removeLabelIds: ['INBOX', 'SNOOZED'],
          })
          break
        case 'follow-up':
        case 'reply-needed':
          await runActionAsync(suggestion.messageId, 'star')
          break
        case 'unsubscribe-archive':
          await unsubscribeArchiveMutation.mutateAsync(suggestion.messageId)
          break
        case 'trash':
          await runActionAsync(suggestion.messageId, 'trash')
          break
        case 'spam':
          await runActionAsync(suggestion.messageId, 'spam')
          break
        case 'keep-inbox':
        case 'waiting-on':
        case 'read-later':
        case 'needs-review':
          break
      }
    },
    [runActionAsync, unsubscribeArchiveMutation, updateLabelsMutation],
  )

  const retriageSuggestions = useCallback(
    async (suggestions: MailActionSuggestion[]) => {
      const messageIds = new Set(
        suggestions.map((suggestion) => suggestion.messageId),
      )
      const response = await retriageActionSuggestions.mutateAsync({
        messages: messages.filter((message) => messageIds.has(message.id)),
        labels: labelsQuery.data ?? [],
        account: statusQuery.data?.profile?.emailAddress ?? null,
      })
      return response.suggestions
    },
    [
      labelsQuery.data,
      messages,
      retriageActionSuggestions,
      statusQuery.data?.profile?.emailAddress,
    ],
  )

  const refreshActionSuggestions = useCallback(async () => {
    if (messages.length === 0) return
    try {
      await retriageActionSuggestions.mutateAsync({
        messages,
        labels: labelsQuery.data ?? [],
        account: statusQuery.data?.profile?.emailAddress ?? null,
      })
    } catch (error) {
      console.error('Failed to refresh action suggestions:', error)
    }
  }, [
    labelsQuery.data,
    messages,
    retriageActionSuggestions,
    statusQuery.data?.profile?.emailAddress,
  ])

  useMailKeyboard({
    disabled: !!composer,
    messages,
    selectedId,
    selectedMessage,
    currentMessage: messageQuery.data,
    onSelect: handleSelectMessage,
    onAction: runAction,
    onReply: openReply,
  })

  useEffect(() => {
    resetMoldableNavigation()
  }, [])

  useMoldableNavigationPop(() => {
    if (selectedIdRef.current) {
      closeReader('none')
    }
  })

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as {
        mailView?: unknown
        mailMessageId?: unknown
      } | null

      if (
        state?.mailView === 'message' &&
        typeof state.mailMessageId === 'string'
      ) {
        cancelReaderCloseAnimation()
        readerHistoryOpenRef.current = true
        setSelectedId(state.mailMessageId)
        return
      }

      if (selectedIdRef.current) {
        readerHistoryOpenRef.current = false
        if (!readerClosingRef.current) animateReaderClose()
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [animateReaderClose, cancelReaderCloseAnimation])

  useEffect(() => {
    return () => {
      if (readerCloseTimerRef.current !== null) {
        window.clearTimeout(readerCloseTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (selectedId && !selectedMessage) {
      dismissReader()
    }
  }, [dismissReader, selectedId, selectedMessage])

  useEffect(() => {
    setSelectedBulkIds((current) => {
      if (current.size === 0) return current
      const visibleIds = new Set(messages.map((message) => message.id))
      const next = new Set([...current].filter((id) => visibleIds.has(id)))
      return next.size === current.size ? current : next
    })
  }, [messages])

  useEffect(() => {
    if (showingDrafts && drafts.length === 0 && !draftsQuery.isLoading) {
      setFolderId('INBOX')
    }
  }, [drafts.length, draftsQuery.isLoading, showingDrafts])

  useEffect(() => {
    const handleCommandMenuShortcut = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== 'k' ||
        (!event.metaKey && !event.ctrlKey)
      ) {
        return
      }

      event.preventDefault()
      window.parent.postMessage({ type: 'moldable:toggle-command-menu' }, '*')
    }

    window.addEventListener('keydown', handleCommandMenuShortcut, true)
    return () => {
      window.removeEventListener('keydown', handleCommandMenuShortcut, true)
    }
  }, [])

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'oauth-success') {
        void queryClient.invalidateQueries({
          queryKey: ['mail-status', workspaceId],
        })
        void queryClient.invalidateQueries({
          queryKey: ['mail-messages', workspaceId],
        })
        void queryClient.invalidateQueries({
          queryKey: ['mail-contacts', workspaceId],
        })
      }

      if (event.data?.type === 'moldable:chat-state') {
        const safePadding = Number(event.data.safePadding)
        if (Number.isFinite(safePadding)) {
          document.documentElement.style.setProperty(
            '--emails-action-dock-safe-padding',
            `${Math.max(0, safePadding)}px`,
          )
        }
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [queryClient, workspaceId])

  useEffect(() => {
    if (!messageQuery.data) return

    window.parent.postMessage(
      {
        type: 'moldable:set-chat-instructions',
        text: `The user is viewing an email from ${senderName(
          messageQuery.data.from,
        )} with subject "${messageQuery.data.subject}". Snippet: ${
          messageQuery.data.snippet
        }`,
      },
      '*',
    )
  }, [messageQuery.data])

  useEffect(() => {
    if (messageQuery.data && messageQuery.data.unread && messageQuery.data.id) {
      runAction(messageQuery.data.id, 'markRead')
    }
  }, [messageQuery.data, runAction])

  const unreadCount = useMemo(
    () =>
      inboxUnreadQuery.data?.resultSizeEstimate ??
      inboxUnreadQuery.data?.messages.length ??
      0,
    [inboxUnreadQuery.data],
  )
  const triageResponse = actionSuggestionsQuery.data
  const triageLoading =
    (actionSuggestionsQuery.isLoading && !actionSuggestionsQuery.data) ||
    retriageActionSuggestions.isPending
  const {
    fetchNextPage: fetchNextMessagesPage,
    hasNextPage: hasNextMessagesPage,
    isFetchingNextPage: isFetchingNextMessagesPage,
  } = messagesQuery
  const hasMoreMessages = !showingDrafts && Boolean(hasNextMessagesPage)
  const loadingMoreMessages = !showingDrafts && isFetchingNextMessagesPage
  const loadMoreMessages = useCallback(() => {
    if (showingDrafts || !hasNextMessagesPage || isFetchingNextMessagesPage) {
      return
    }
    void fetchNextMessagesPage()
  }, [
    fetchNextMessagesPage,
    hasNextMessagesPage,
    isFetchingNextMessagesPage,
    showingDrafts,
  ])

  const handleSearch = async (event?: FormEvent) => {
    event?.preventDefault()
    setSelectedBulkIds(new Set())
    dismissReader()

    const naturalLanguageQuery = searchInput.trim()
    const searchRequestId = searchRequestIdRef.current + 1
    searchRequestIdRef.current = searchRequestId

    if (!naturalLanguageQuery) {
      setQuery('')
      setGeneratedSearch(null)
      setSearchError(null)
      return
    }

    setFolderId('all')
    setInboxMode('inbox')
    setQuery('')
    setGeneratedSearch(null)
    setSearchError(null)

    try {
      const generated = await generateSearchQuery.mutateAsync({
        query: naturalLanguageQuery,
        currentLabelId: showingDrafts ? 'INBOX' : folderId,
      })
      if (searchRequestIdRef.current !== searchRequestId) return
      const generatedQuery = generated.gmailQuery || naturalLanguageQuery
      queryClient.removeQueries({
        queryKey: [
          'mail-messages',
          workspaceId,
          generated.labelId,
          generatedQuery,
        ],
        exact: true,
      })
      setGeneratedSearch(generated)
      setQuery(generatedQuery)
      if (generated.labelId !== DRAFT_FOLDER_ID) {
        setFolderId(generated.labelId)
        setInboxMode('inbox')
      }
    } catch {
      if (searchRequestIdRef.current !== searchRequestId) return
      setGeneratedSearch(null)
      queryClient.removeQueries({
        queryKey: ['mail-messages', workspaceId, 'all', naturalLanguageQuery],
        exact: true,
      })
      setFolderId('all')
      setInboxMode('inbox')
      setQuery(naturalLanguageQuery)
      setSearchError(
        'AI search translation is unavailable; searching all mail for your words instead.',
      )
    }
  }

  const clearSearch = () => {
    searchRequestIdRef.current += 1
    setSelectedBulkIds(new Set())
    setSearchInput('')
    setQuery('')
    setGeneratedSearch(null)
    setSearchError(null)
    dismissReader()
  }

  const handleFolderChange = useCallback(
    (nextFolderId: string, nextInboxMode?: 'triaged' | 'inbox') => {
      setSelectedBulkIds(new Set())
      setFolderId(nextFolderId)
      if (nextFolderId === 'INBOX') {
        setInboxMode(nextInboxMode ?? 'inbox')
      } else {
        setInboxMode('inbox')
      }
      dismissReader()
    },
    [dismissReader],
  )

  const handleSend = () => {
    if (!composer) return
    const draftId = composer.draftId
    sendMutation.mutate(composer, {
      onSuccess: () => {
        closeComposer('pop')
        if (draftId) deleteDraftMutation.mutate(draftId)
      },
    })
  }

  const handleComposerCloseRequest = () => {
    if (!composer) return
    if (!hasDraftContent(composer)) {
      if (composer.draftId) deleteDraftMutation.mutate(composer.draftId)
      closeComposer('pop')
      return
    }
    setDraftClosePromptOpen(true)
  }

  const handleSaveDraftAndClose = () => {
    if (!composer) return
    saveDraftMutation.mutate(composer, {
      onSuccess: () => {
        closeComposer('pop')
      },
    })
  }

  const handleDiscardDraftAndClose = () => {
    const draftId = composer?.draftId
    closeComposer('pop')
    if (draftId) deleteDraftMutation.mutate(draftId)
  }

  const handleDisconnect = () => {
    searchRequestIdRef.current += 1
    disconnectGmail.mutate(undefined, {
      onSuccess: () => {
        dismissReader()
        closeComposer('pop')
        setQuery('')
        setSearchInput('')
        setGeneratedSearch(null)
        setSearchError(null)
      },
    })
  }

  const mailCommands = useMemo(
    () =>
      statusQuery.data?.authenticated
        ? [
            ...MAIL_BASE_COMMANDS,
            ...(snoozedCount > 0 ? [MAIL_SNOOZED_COMMAND] : []),
            ...(drafts.length > 0 ? [MAIL_DRAFTS_COMMAND] : []),
            ...(readerOpen ? MAIL_DETAIL_COMMANDS : []),
          ]
        : [],
    [drafts.length, readerOpen, snoozedCount, statusQuery.data?.authenticated],
  )

  useEffect(() => {
    if (window.parent === window) return

    window.parent.postMessage(
      {
        type: 'moldable:set-app-commands',
        appId: 'mail',
        commands: mailCommands,
      },
      '*',
    )
  }, [mailCommands])

  useEffect(() => {
    const handleCommand = (event: MessageEvent) => {
      if (event.data?.type === 'moldable:navigation-gesture') {
        if (
          event.data.direction === 'back' &&
          selectedId &&
          !composer &&
          !draftClosePromptOpen
        ) {
          closeReader()
        }
        return
      }

      if (event.data?.type !== 'moldable:command') return

      switch (event.data.command) {
        case 'mail.compose':
          openComposer(emptyComposer())
          break
        case 'mail.search':
          dismissReader()
          window.setTimeout(() => {
            document
              .querySelector<HTMLInputElement>('[data-mail-search-input]')
              ?.focus()
          }, 0)
          break
        case 'mail.refresh':
          if (!showingDrafts) void refetchMessages()
          break
        case 'mail.reply':
          if (messageQuery.data) openReply(messageQuery.data)
          break
        case 'mail.archive':
          if (selectedId) runAction(selectedId, 'archive')
          break
        case 'mail.trash':
          if (selectedId) runAction(selectedId, 'trash')
          break
        case 'mail.spam':
          if (selectedId) runAction(selectedId, 'spam')
          break
        case 'mail.toggle-read':
          if (selectedMessage) {
            runAction(
              selectedMessage.id,
              selectedMessage.unread ? 'markRead' : 'markUnread',
            )
          }
          break
        case 'mail.toggle-star':
          if (selectedMessage) {
            runAction(
              selectedMessage.id,
              selectedMessage.starred ? 'unstar' : 'star',
            )
          }
          break
        case 'mail.toggle-important':
          if (selectedMessage) {
            runAction(
              selectedMessage.id,
              selectedMessage.important ? 'unimportant' : 'important',
            )
          }
          break
        case 'mail.add-label':
          if (selectedMessage) {
            window.dispatchEvent(new CustomEvent('mail:open-label-picker'))
          }
          break
        case 'mail.open-inbox':
          handleFolderChange('INBOX', 'inbox')
          break
        case 'mail.open-sent':
          handleFolderChange('SENT')
          break
        case 'mail.open-all':
          handleFolderChange('all')
          break
        case 'mail.open-spam':
          handleFolderChange('SPAM')
          break
        case 'mail.open-trash':
          handleFolderChange('TRASH')
          break
        case 'mail.open-drafts':
          handleFolderChange(DRAFT_FOLDER_ID)
          break
        case 'mail.open-snoozed':
          handleFolderChange('SNOOZED')
          break
      }
    }

    window.addEventListener('message', handleCommand)
    return () => window.removeEventListener('message', handleCommand)
  }, [
    dismissReader,
    closeReader,
    composer,
    draftClosePromptOpen,
    handleFolderChange,
    messageQuery.data,
    refetchMessages,
    openComposer,
    openReply,
    runAction,
    selectedId,
    selectedMessage,
    showingDrafts,
  ])

  if (statusQuery.isLoading) {
    return (
      <div className="bg-background text-foreground flex h-full min-h-0">
        <MoldableLoadingScreen label="Loading Mail" />
      </div>
    )
  }

  if (!statusQuery.data?.authenticated) {
    return (
      <ConnectScreen
        error={statusQuery.error}
        onConnect={() => {
          void connectGmail()
        }}
      />
    )
  }

  const currentUnread = Boolean(
    messageQuery.data?.unread ?? selectedMessage?.unread,
  )
  const currentStarred = Boolean(
    messageQuery.data?.starred ?? selectedMessage?.starred,
  )
  const currentImportant = Boolean(
    messageQuery.data?.important ?? selectedMessage?.important,
  )
  const currentSpam = Boolean(
    (messageQuery.data ?? selectedMessage)?.labelIds.includes('SPAM'),
  )

  return (
    <div className="bg-background text-foreground flex h-full min-h-0 flex-col overflow-hidden">
      {readerOpen ? (
        <EmailView
          message={messageQuery.data}
          thread={threadQuery.data}
          fallback={selectedMessage}
          loading={messageQuery.isLoading || threadQuery.isLoading}
          folderId={folderId}
          canGoPrevious={Boolean(previousMessage)}
          canGoNext={Boolean(nextMessage)}
          onBack={closeReader}
          closing={readerClosing}
          onPrevious={() =>
            previousMessage && replaceReaderMessage(previousMessage.id)
          }
          onNext={() => nextMessage && replaceReaderMessage(nextMessage.id)}
          onTrash={() => selectedId && runAction(selectedId, 'trash')}
          onToggleStar={() =>
            selectedMessage &&
            runAction(selectedMessage.id, currentStarred ? 'unstar' : 'star')
          }
          onToggleRead={() =>
            selectedMessage &&
            runAction(
              selectedMessage.id,
              currentUnread ? 'markRead' : 'markUnread',
            )
          }
          onMarkImportant={() =>
            selectedMessage &&
            runAction(
              selectedMessage.id,
              currentImportant ? 'unimportant' : 'important',
            )
          }
          onToggleSpam={() =>
            selectedMessage &&
            runAction(selectedMessage.id, currentSpam ? 'notSpam' : 'spam')
          }
        />
      ) : (
        <>
          <InboxHeader
            account={statusQuery.data.profile?.emailAddress ?? 'Gmail'}
            folderId={folderId}
            inboxMode={inboxMode}
            query={query}
            searchInput={searchInput}
            unreadCount={unreadCount}
            triagedCount={triageResponse?.suggestions.length ?? 0}
            draftCount={drafts.length}
            snoozedCount={snoozedCount}
            refreshing={
              !showingDrafts &&
              messagesQuery.isFetching &&
              !messagesQuery.isFetchingNextPage
            }
            disconnecting={disconnectGmail.isPending}
            searchTranslating={generateSearchQuery.isPending}
            generatedSearch={generatedSearch}
            searchError={searchError}
            onCompose={() => openComposer(emptyComposer())}
            onDisconnect={handleDisconnect}
            onFolderChange={handleFolderChange}
            onRefresh={() => {
              if (!showingDrafts) void refetchMessages()
            }}
            onSearchInputChange={setSearchInput}
            onSearch={handleSearch}
            onClearSearch={clearSearch}
          />
          <div className="min-h-0 flex-1">
            <InboxView
              messages={messages}
              selectedId={selectedId}
              loading={
                showingDrafts ? draftsQuery.isLoading : messagesQuery.isLoading
              }
              searchLoading={
                !showingDrafts &&
                (generateSearchQuery.isPending ||
                  Boolean(
                    query &&
                      messagesQuery.isFetching &&
                      !messagesQuery.isFetchingNextPage,
                  ))
              }
              error={showingDrafts ? draftsQuery.error : messagesQuery.error}
              folderId={folderId}
              query={query}
              account={statusQuery.data.profile?.emailAddress ?? null}
              unreadCount={unreadCount}
              actionError={
                actionMutation.error ??
                unsubscribeArchiveMutation.error ??
                updateLabelsMutation.error
              }
              onSelect={handleSelectMessage}
              onReply={handleReplyFromRow}
              onArchive={(id) => runAction(id, 'archive')}
              onUnsubscribeArchive={(id) =>
                unsubscribeArchiveMutation.mutate(id)
              }
              onSnooze={(id, until) => runAction(id, 'snooze', until)}
              onUnsnooze={(id) => runAction(id, 'unsnooze')}
              onSpam={(id) => runAction(id, 'spam')}
              selectedMessageIds={selectedBulkIds}
              selectionActive={bulkSelectionActive}
              onToggleMessageSelected={toggleBulkSelected}
              hasMoreMessages={hasMoreMessages}
              loadingMore={loadingMoreMessages}
              onLoadMore={loadMoreMessages}
              hideMessageList={
                folderId === 'INBOX' &&
                inboxMode === 'triaged' &&
                !query &&
                !showingDrafts
              }
              practicePanel={
                folderId === 'INBOX' &&
                inboxMode === 'triaged' &&
                !query &&
                !showingDrafts ? (
                  <ActionSuggestionsPanel
                    messages={messages}
                    labels={labelsQuery.data ?? []}
                    response={triageResponse}
                    loading={triageLoading}
                    error={actionSuggestionsQuery.error}
                    onRefresh={() => void refreshActionSuggestions()}
                    onRetriage={retriageSuggestions}
                    onSelectMessage={handleSelectMessage}
                    onReply={handleReplyFromRow}
                    onArchive={(id) => runAction(id, 'archive')}
                    onUnsubscribeArchive={(id) =>
                      unsubscribeArchiveMutation.mutate(id)
                    }
                    onSnooze={(id, until) => runAction(id, 'snooze', until)}
                    onUnsnooze={(id) => runAction(id, 'unsnooze')}
                    onSpam={(id) => runAction(id, 'spam')}
                    onApprove={approveActionSuggestion}
                    onRecordSignal={(signal) =>
                      recordActionSuggestionSignal.mutateAsync({
                        ...signal,
                        account:
                          statusQuery.data?.profile?.emailAddress ?? null,
                      })
                    }
                  />
                ) : null
              }
            />
          </div>
        </>
      )}

      {readerOpen && selectedMessage && !readerClosing ? (
        <EmailActionDock
          onReply={() => messageQuery.data && openReply(messageQuery.data)}
          onArchive={() => {
            dismissReader()
            runAction(selectedMessage.id, 'archive')
          }}
          onSnooze={(until) => {
            dismissReader()
            runAction(selectedMessage.id, 'snooze', until)
          }}
          onUnsnooze={() => {
            dismissReader()
            runAction(selectedMessage.id, 'unsnooze')
          }}
          isSnoozed={selectedMessage.labelIds.includes('SNOOZED')}
          onTrash={() => {
            dismissReader()
            runAction(selectedMessage.id, 'trash')
          }}
          onSpam={() => {
            dismissReader()
            runAction(selectedMessage.id, 'spam')
          }}
        />
      ) : null}

      {!readerOpen && bulkSelectionActive ? (
        <BulkEmailActionDock
          selectedCount={selectedBulkIds.size}
          onClear={clearBulkSelection}
          onArchive={() => runBulkAction('archive')}
          onArchiveWithLabel={runBulkArchiveWithLabel}
          onSnooze={(until) => runBulkAction('snooze', until)}
          onSpam={() => runBulkAction('spam')}
          onTrash={() => runBulkAction('trash')}
        />
      ) : null}

      {composer ? (
        <Composer
          composer={composer}
          contacts={contactsQuery.data ?? []}
          error={sendMutation.error}
          sending={sendMutation.isPending}
          onChange={setComposer}
          onContactSearch={setContactSearch}
          onClose={handleComposerCloseRequest}
          onSubmit={handleSend}
        />
      ) : null}

      <AlertDialog
        open={draftClosePromptOpen}
        onOpenChange={setDraftClosePromptOpen}
      >
        <AlertDialogContent className="sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Save draft?</AlertDialogTitle>
            <AlertDialogDescription>
              Keep this message in Drafts or discard it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer"
              onClick={handleDiscardDraftAndClose}
            >
              Discard
            </Button>
            <Button
              type="button"
              className="cursor-pointer"
              disabled={saveDraftMutation.isPending}
              onClick={handleSaveDraftAndClose}
            >
              Save
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

interface InboxHeaderProps {
  account: string
  folderId: string
  inboxMode: 'triaged' | 'inbox'
  query: string
  searchInput: string
  unreadCount: number
  triagedCount: number
  draftCount: number
  snoozedCount: number
  refreshing: boolean
  disconnecting: boolean
  searchTranslating: boolean
  generatedSearch: GeneratedMailSearchQuery | null
  searchError: string | null
  onCompose: () => void
  onDisconnect: () => void
  onFolderChange: (folderId: string, inboxMode?: 'triaged' | 'inbox') => void
  onRefresh: () => void
  onSearchInputChange: (value: string) => void
  onSearch: (event?: FormEvent) => void
  onClearSearch: () => void
}

function InboxHeader({
  account,
  folderId,
  inboxMode,
  query,
  searchInput,
  unreadCount,
  triagedCount,
  draftCount,
  snoozedCount,
  refreshing,
  disconnecting,
  searchTranslating,
  generatedSearch,
  searchError,
  onCompose,
  onDisconnect,
  onFolderChange,
  onRefresh,
  onSearchInputChange,
  onSearch,
  onClearSearch,
}: InboxHeaderProps) {
  return (
    <div className="emails-inbox-header shrink-0">
      <AppHeader
        title="Inbox"
        description={account}
        desktop={false}
        actions={[
          {
            id: 'mail.compose',
            icon: PenLine,
            label: 'Compose',
            onPress: onCompose,
          },
          {
            id: 'mail.refresh',
            icon: RefreshCcw,
            label: 'Refresh',
            placement: 'overflow',
            onPress: onRefresh,
          },
          {
            id: 'mail.disconnect',
            icon: LogOut,
            label: 'Disconnect Gmail',
            placement: 'overflow',
            disabled: disconnecting,
            onPress: onDisconnect,
          },
        ]}
      />
      <DesktopOnly>
        <Toolbar
          position="top"
          variant="plain"
          material="none"
          className="px-5"
        >
          <div className="mx-auto flex w-full max-w-[44rem] items-center gap-4">
            <ToolbarContent>
              <ToolbarTitle className="emails-serif text-xl">
                Inbox
              </ToolbarTitle>
              <ToolbarDescription>{account}</ToolbarDescription>
            </ToolbarContent>
            <ToolbarActions>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:bg-muted hover:text-foreground size-9 cursor-pointer rounded-full"
                    onClick={onRefresh}
                    aria-label="Refresh"
                  >
                    <RefreshCcw
                      className={cn('size-4', refreshing && 'animate-spin')}
                    />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p>Refresh</p>
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:bg-muted hover:text-foreground size-9 cursor-pointer rounded-full"
                    disabled={disconnecting}
                    onClick={onDisconnect}
                    aria-label="Disconnect Gmail"
                  >
                    <LogOut className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p>Disconnect Gmail</p>
                </TooltipContent>
              </Tooltip>
              <Button
                type="button"
                size="sm"
                className="ml-1 h-9 cursor-pointer gap-1.5 rounded-full px-3.5 text-sm font-medium"
                onClick={onCompose}
              >
                <PenLine className="size-4" />
                <span className="hidden sm:inline">Compose</span>
              </Button>
            </ToolbarActions>
          </div>
        </Toolbar>
      </DesktopOnly>

      <div className="px-5 pb-2 pt-3">
        <div className="mx-auto w-full max-w-[44rem]">
          <form onSubmit={onSearch}>
            <div className="relative">
              <Search className="text-muted-foreground pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2" />
              <Input
                data-mail-search-input
                value={searchInput}
                onChange={(event) => onSearchInputChange(event.target.value)}
                placeholder="Ask in plain English, e.g. unread with attachments"
                aria-label="Search mail with natural language"
                className={cn(
                  'emails-search-input bg-muted/50 h-10 rounded-full border-transparent pl-10 pr-10 text-[13.5px]',
                  'placeholder:text-muted-foreground/70',
                )}
              />
              {searchTranslating ? (
                <div className="text-muted-foreground pointer-events-none absolute right-4 top-1/2 -translate-y-1/2">
                  <Loader2 className="size-4 animate-spin" />
                </div>
              ) : query || searchInput ? (
                <div className="text-muted-foreground/70 pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1 text-[10.5px]">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="text-muted-foreground hover:bg-muted hover:text-foreground pointer-events-auto flex size-6 cursor-pointer items-center justify-center rounded-full"
                        onClick={onClearSearch}
                        aria-label="Clear search"
                      >
                        <X className="size-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      <p>Clear search</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              ) : null}
            </div>
            {searchError ? (
              <p className="text-destructive mt-1.5 px-3 text-[11px]">
                {searchError}
              </p>
            ) : generatedSearch && query ? (
              <p className="text-muted-foreground mt-1.5 truncate px-3 text-[11px]">
                Gmail search:{' '}
                <code className="bg-muted text-foreground rounded px-1 py-0.5 font-mono">
                  {query}
                </code>
              </p>
            ) : null}
          </form>

          <nav className="mt-4 flex gap-1 overflow-x-auto pb-1">
            {[
              {
                id: 'TRIAGED',
                folderId: 'INBOX',
                inboxMode: 'triaged' as const,
                label: 'Triaged',
                icon: Sparkles,
              },
              {
                ...folders[0],
                folderId: 'INBOX',
                inboxMode: 'inbox' as const,
              },
              ...(snoozedCount > 0 || folderId === 'SNOOZED'
                ? [{ ...folders[1], folderId: 'SNOOZED' }]
                : []),
              ...(draftCount > 0
                ? [
                    {
                      id: DRAFT_FOLDER_ID,
                      folderId: DRAFT_FOLDER_ID,
                      label: 'Drafts',
                      icon: FileText,
                    },
                  ]
                : []),
              ...folders
                .slice(2)
                .map((folder) => ({ ...folder, folderId: folder.id })),
            ].map((folder) => {
              if (!folder) return null
              const Icon = folder.icon
              const active =
                folder.folderId === 'INBOX'
                  ? folderId === 'INBOX' && folder.inboxMode === inboxMode
                  : folder.folderId === folderId
              const count =
                folder.id === 'TRIAGED'
                  ? triagedCount
                  : folder.id === 'INBOX'
                    ? unreadCount
                    : folder.id === DRAFT_FOLDER_ID
                      ? draftCount
                      : folder.id === 'SNOOZED'
                        ? snoozedCount
                        : 0

              return (
                <button
                  key={folder.id}
                  type="button"
                  className={cn(
                    'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors',
                    active
                      ? 'bg-foreground text-background'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                  onClick={() =>
                    onFolderChange(folder.folderId, folder.inboxMode)
                  }
                >
                  <Icon className="size-3.5" />
                  <span>{folder.label}</span>
                  {count > 0 ? (
                    <span
                      className={cn(
                        'ml-0.5 rounded-full px-1.5 text-[10px] font-semibold tabular-nums',
                        active
                          ? 'bg-background/20 text-background'
                          : 'bg-muted text-foreground/90',
                      )}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </nav>
        </div>
      </div>
    </div>
  )
}
