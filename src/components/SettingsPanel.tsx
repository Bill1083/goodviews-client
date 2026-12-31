import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabaseClient'
import { getProfile, getStreamingProviders, getWrappedAvailability, updateProfile, deleteAccount } from '../services/apiClient'
import type { ProfileData } from '../services/apiClient'
import { useBodyScrollLock } from '../hooks/useBodyScrollLock'
import { useSerialQueue } from '../hooks/useSerialQueue'
import { useAuthStore } from '../store/authStore'
import { NEON_COLORS, usePreferencesStore } from '../store/preferencesStore'
import { verifyReauth } from '../utils/mfa'
import { PASSWORD_HINT, PASSWORD_MAX_LENGTH, validatePassword } from '../utils/passwordPolicy'
import { useInstallMethod } from '../pwa/installPrompt'
import InstallApp from './InstallApp'
import PastWrapped from './PastWrapped'
import ReauthField from './ReauthField'
import { BRAND } from '../config/brand'

/** Confirmations are portalled to <body> on purpose.
 *  SettingsDrawer slides in with a CSS transform, and a transformed ancestor
 *  becomes the containing block for `position: fixed` descendants — so a
 *  dialog rendered in place landed at the top of the drawer's own (scrolled)
 *  box instead of in front of the reader, who then couldn't scroll to it.
 *  Out here it centres on the viewport wherever the panel happens to be
 *  scrolled to. */
function ConfirmOverlay({ onDismiss, children }: { onDismiss: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onDismiss() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDismiss])

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
      onClick={onDismiss}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="panel-card dialog-scale-in flex w-full max-w-sm flex-col gap-5 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

function SectionHeading({ icon, tone = 'teal', children }: { icon: React.ReactNode; tone?: 'teal' | 'red'; children: React.ReactNode }) {
  return (
    <div className={`mb-4 flex items-center gap-2 ${tone === 'red' ? 'text-red-400' : 'text-teal'}`}>
      {icon}
      <h2 className="text-sm font-semibold uppercase tracking-wide">{children}</h2>
    </div>
  )
}

const iconClass = 'h-4 w-4'
const iconProps = { xmlns: 'http://www.w3.org/2000/svg', fill: 'none', viewBox: '0 0 24 24', stroke: 'currentColor', strokeWidth: 2, className: iconClass } as const

const PrivacyIcon = () => (
  <svg {...iconProps}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
)
const NotificationsIcon = () => (
  <svg {...iconProps}><path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
)
const SecurityIcon = () => (
  <svg {...iconProps}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
)
const AccountIcon = () => (
  <svg {...iconProps}><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
)
const DangerIcon = () => (
  <svg {...iconProps}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
)
const AppearanceIcon = () => (
  <svg {...iconProps}><path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a4 4 0 115.656 0M9.172 16.172a4 4 0 010-5.656 4 4 0 015.656 0 4 4 0 010 5.656" /></svg>
)
const WrappedIcon = () => (
  <svg {...iconProps}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2" /><path strokeLinecap="round" d="M12 6.5h.01M12 17.5h.01M6.5 12h.01M17.5 12h.01" /></svg>
)
const InstallIcon = () => (
  <svg {...iconProps}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" /></svg>
)
const StreamingIcon = () => (
  <svg {...iconProps}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM8 20h8M12 16v4" /></svg>
)

/** Every Settings toggle/select writes one profile field via updateProfile
 *  and reads it back off the shared ['profile'] query. Three layered bugs
 *  made rapid tapping lose or revert changes:
 *
 *  1. Nothing showed on screen until the round trip finished — fixed by
 *     applying the change to the cached profile the instant it's tapped.
 *  2. Tapping the same field again before the first request finished fired
 *     a second, overlapping request — cancelQueries only stops a *query*
 *     refetch, not the mutation's own in-flight call, so two in-flight PUTs
 *     could land out of order. useSerialQueue fixes this: at most one
 *     request per field in flight at a time, a burst of taps collapses to
 *     just the latest value.
 *  3. Every call site computed its *next* value by reading straight off
 *     `profile`, which only updates once React re-renders — two taps close
 *     together (different logos, or the same one twice) both fire *before*
 *     that render lands, so both read the same pre-tap snapshot and the
 *     second one's change (for an array field, the *entire array*) could
 *     overwrite the first's. currentValue() fixes this by tracking "what
 *     did we last decide" in a plain ref — unlike anything derived from a
 *     render, a ref updates synchronously on every call, so even several
 *     taps in one tick each build on the previous tap's real result.
 *  4. The one that survived the first two rounds: resyncing via
 *     invalidateQueries fires a separate, independent GET — which has no
 *     ordering guarantee relative to a newer optimistic tap, and a refetch
 *     *replaces* the cache wholesale. So that GET landing after a newer tap
 *     would stomp the newer value with the older one it was actually
 *     fetched for — "settles, then randomly bounces back" with exactly the
 *     "random" timing of a race, because it was one. Fixed by dropping the
 *     separate GET and resyncing off each PUT's own response instead,
 *     always pinning *our* field to the live ref rather than to that
 *     response's version of it (see the comment inline below). */
function useOptimisticProfileField<K extends keyof ProfileData>(field: K, onSettledExtra?: () => void) {
  const qc = useQueryClient()
  const desiredRef = useRef<ProfileData[K] | undefined>(undefined)

  const enqueue = useSerialQueue<K, ProfileData[K]>(
    async (f, val) => {
      // Resync off THIS request's own response, not a separate
      // invalidate-triggered GET — that GET is an independent request with
      // no ordering guarantee relative to a newer optimistic tap, so it
      // could land *after* one and stomp it with the older value it was
      // actually fetched for. A PUT's response can't suffer that specific
      // race (it's this exact request's own answer), but it can still be
      // stale by the time it arrives if a newer tap updated desiredRef in
      // the meantime — which is why `field` is pinned to the *live* ref
      // read here, not to `val` or anything captured earlier, and not to
      // whatever the response itself says that field is now.
      try {
        const fresh = await updateProfile({ [f]: val } as Partial<Parameters<typeof updateProfile>[0]>)
        qc.setQueryData<ProfileData>(['profile'], (old) => ({
          ...(old ?? fresh),
          ...fresh,
          [field]: desiredRef.current !== undefined ? desiredRef.current : fresh[field],
        }))
      } catch (err) {
        // A genuine server-side rejection (not just a slow response) has
        // no "own response" to resync from — fall back to an actual
        // refetch so the field doesn't stay stuck on an optimistic value
        // the server never actually accepted. This path is rare (invalid
        // writes, not normal taps), so it doesn't reintroduce the
        // overlapping-GET race the common success path above avoids.
        qc.invalidateQueries({ queryKey: ['profile'] })
        throw err
      }
    },
    () => onSettledExtra?.(),
  )

  const mutate = (val: ProfileData[K]) => {
    desiredRef.current = val
    qc.setQueryData<ProfileData>(['profile'], (old) => (old ? { ...old, [field]: val } : old))
    enqueue(field, val)
  }

  /** The base to compute a *next* value from — this session's own last
   *  decision for this field if it's made one yet, otherwise the server's
   *  own value. Always use this instead of reading `profile` directly when
   *  figuring out what a tap should change the value *to*. */
  const currentValue = (serverValue: ProfileData[K]): ProfileData[K] =>
    desiredRef.current !== undefined ? desiredRef.current : serverValue

  return { mutate, currentValue }
}

/** The full settings UI — shared between the full-page /settings route (for
 *  direct links/bookmarks), the SettingsDrawer opened from the navbar on
 *  every other page, and an always-visible inline column on Profile at wide
 *  viewports. `onClose` is "I'm done here": it navigates back on the page,
 *  or closes the drawer — omit it (as the inline column does) for a
 *  persistent, non-dismissible instance, which also drops the close button
 *  and shrinks the header to fit a narrower column. */
export default function SettingsPanel({ onClose, closeLabel = 'Back' }: { onClose?: () => void; closeLabel?: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  const qc = useQueryClient()
  const installMethod = useInstallMethod()
  const { data: wrapped } = useQuery({
    queryKey: ['stats', 'wrapped', 'availability'],
    queryFn: getWrappedAvailability,
    staleTime: 10 * 60_000,
  })
  const pastWrapped = wrapped?.history ?? []
  const streamingSectionRef = useRef<HTMLElement>(null)
  const [highlightStreaming, setHighlightStreaming] = useState(false)
  const userEmail = useAuthStore((s) => s.user?.email) ?? ''
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('')
  const [deleteReauth, setDeleteReauth] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [emailReauth, setEmailReauth] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordReauth, setPasswordReauth] = useState('')
  const [passwordMismatch, setPasswordMismatch] = useState(false)
  const [passwordPolicyError, setPasswordPolicyError] = useState<string | null>(null)

  // Two-factor (TOTP) enrollment flow
  const [enrolling, setEnrolling] = useState(false)
  const [enrollFactorId, setEnrollFactorId] = useState<string | null>(null)
  const [enrollQr, setEnrollQr] = useState<string | null>(null)
  const [enrollSecret, setEnrollSecret] = useState<string | null>(null)
  const [enrollCode, setEnrollCode] = useState('')
  const [enrollError, setEnrollError] = useState<string | null>(null)
  const [showDisableMfaConfirm, setShowDisableMfaConfirm] = useState(false)

  const hoverHighlightEnabled = usePreferencesStore((s) => s.hoverHighlightEnabled)
  const hoverHighlightColor = usePreferencesStore((s) => s.hoverHighlightColor)
  const setHoverHighlightEnabled = usePreferencesStore((s) => s.setHoverHighlightEnabled)
  const setHoverHighlightColor = usePreferencesStore((s) => s.setHoverHighlightColor)

  const confirmOpen = showSignOutConfirm || showDeleteConfirm || showDisableMfaConfirm
  useBodyScrollLock(confirmOpen)

  // The drawer and the profile's inline column scroll themselves, and the
  // drawer already holds the body lock while it's open (so the shared hook
  // won't pick them up) — freeze them here instead, or the settings slide
  // around behind the dialog.
  useEffect(() => {
    if (!confirmOpen) return
    const panels = Array.from(document.querySelectorAll<HTMLElement>('[data-settings-scroll]'))
    const previous = panels.map((el) => el.style.overflow)
    panels.forEach((el) => { el.style.overflow = 'hidden' })
    return () => { panels.forEach((el, i) => { el.style.overflow = previous[i] }) }
  }, [confirmOpen])

  // Deep link from Discover's "Add More" — scrolls to and briefly highlights
  // the Streaming Services section instead of leaving the user to hunt for
  // it. Consumed once: replacing the history state keeps a later back/
  // forward through this same entry (or opening Settings again normally)
  // from re-triggering the scroll+highlight.
  useEffect(() => {
    if ((location.state as { scrollTo?: string } | null)?.scrollTo !== 'streaming-services') return
    // scrollIntoView's "start" aligns the section's top with the viewport's
    // own top edge, which sits right under the app's sticky header — without
    // this, the section lands there and its heading ends up hidden behind
    // it. scroll-margin-top (which scrollIntoView respects natively) pushes
    // the stopping point down by the header's actual rendered height, so
    // this stays correct if the header's height ever changes rather than
    // relying on a guessed pixel value.
    const header = document.querySelector('header')
    const offset = (header?.getBoundingClientRect().height ?? 0) + 16
    if (streamingSectionRef.current) streamingSectionRef.current.style.scrollMarginTop = `${offset}px`
    streamingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setHighlightStreaming(true)
    navigate(location.pathname, { replace: true, state: {} })
    const timer = setTimeout(() => setHighlightStreaming(false), 2600)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: getProfile,
  })

  // The catalog itself barely changes — cached server-side for a week, and
  // client-side for a day, rather than refetched every time Settings opens.
  const { data: streamingProviders, isLoading: streamingProvidersLoading } = useQuery({
    queryKey: ['streaming-providers'],
    queryFn: () => getStreamingProviders(),
    staleTime: 1000 * 60 * 60 * 24,
  })

  const streamingProviderIds = profile?.streaming_provider_ids ?? []

  // Both of these change what For You / Movies of the Day show server-side
  // (see movies.py's streaming filter), not just the profile row — without
  // also invalidating those feeds here, the Discover page keeps serving
  // its last cached fetch (staleTime: 30min) until something else happens
  // to refetch it, which read as "the toggle needs a couple of refreshes
  // to take effect". (['profile'] itself is already invalidated generically
  // by useOptimisticProfileField's onSettled below.)
  const invalidateStreamingDependentFeeds = () => {
    qc.invalidateQueries({ queryKey: ['movies', 'for-you'] })
    qc.invalidateQueries({ queryKey: ['movies', 'movies-of-the-day'] })
  }

  const streamingProvidersMutation = useOptimisticProfileField('streaming_provider_ids', invalidateStreamingDependentFeeds)

  const toggleStreamingProvider = (providerId: number) => {
    const current = streamingProvidersMutation.currentValue(streamingProviderIds)
    const next = current.includes(providerId)
      ? current.filter((id) => id !== providerId)
      : [...current, providerId]
    streamingProvidersMutation.mutate(next)
  }

  const streamingFilterMutation = useOptimisticProfileField('streaming_filter_enabled', invalidateStreamingDependentFeeds)

  const { data: mfaFactors } = useQuery({
    queryKey: ['mfa-factors'],
    queryFn: async () => {
      const { data, error } = await supabase.auth.mfa.listFactors()
      if (error) throw error
      return data
    },
  })
  const verifiedTotp = mfaFactors?.totp.find((f) => f.status === 'verified')
  const hasMfa = !!verifiedTotp

  const visibilityMutation = useOptimisticProfileField('profile_visibility')
  const hideRecentMutation = useOptimisticProfileField('hide_recent_movies')
  const hideFriendsMutation = useOptimisticProfileField('hide_friends_list')
  const muteRecommendationsMutation = useOptimisticProfileField('mute_recommendations')
  const muteFriendRequestsMutation = useOptimisticProfileField('mute_friend_requests')

  const emailMutation = useMutation({
    mutationFn: async (email: string) => {
      const reauthError = await verifyReauth(hasMfa, userEmail, emailReauth)
      if (reauthError) throw new Error(reauthError)
      const { error } = await supabase.auth.updateUser({ email })
      if (error) throw error
    },
    onSuccess: () => {
      setNewEmail('')
      setEmailReauth('')
    },
  })

  const passwordMutation = useMutation({
    mutationFn: async (password: string) => {
      // GoTrue's own GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_CURRENT_PASSWORD checks the
      // literal current_password field server-side, independent of MFA/session status —
      // so this one field is always the actual password, never a TOTP code.
      const { error } = await supabase.auth.updateUser({ password, current_password: passwordReauth })
      if (error) throw error
    },
    onSuccess: () => {
      setNewPassword('')
      setConfirmPassword('')
      setPasswordReauth('')
    },
  })

  const handleUpdateEmail = () => {
    if (!newEmail.trim() || !emailReauth) return
    emailMutation.mutate(newEmail.trim())
  }

  const handleUpdatePassword = () => {
    const policyError = validatePassword(newPassword)
    if (policyError) {
      setPasswordPolicyError(policyError)
      setPasswordMismatch(false)
      return
    }
    setPasswordPolicyError(null)
    if (newPassword !== confirmPassword) {
      setPasswordMismatch(true)
      return
    }
    setPasswordMismatch(false)
    if (!passwordReauth) return
    passwordMutation.mutate(newPassword)
  }

  const startMfaEnroll = async () => {
    setEnrollError(null)
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' })
    if (error) {
      setEnrollError(error.message)
      return
    }
    setEnrollFactorId(data.id)
    setEnrollQr(data.totp.qr_code)
    setEnrollSecret(data.totp.secret)
    setEnrolling(true)
  }

  const cancelMfaEnroll = async () => {
    if (enrollFactorId) {
      await supabase.auth.mfa.unenroll({ factorId: enrollFactorId }).catch(() => {})
    }
    setEnrolling(false)
    setEnrollFactorId(null)
    setEnrollQr(null)
    setEnrollSecret(null)
    setEnrollCode('')
    setEnrollError(null)
  }

  const enrollMutation = useMutation({
    mutationFn: async () => {
      if (!enrollFactorId) throw new Error('Enrollment expired — please try again.')
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enrollFactorId, code: enrollCode })
      if (error) throw error
    },
    onSuccess: () => {
      setEnrolling(false)
      setEnrollFactorId(null)
      setEnrollQr(null)
      setEnrollSecret(null)
      setEnrollCode('')
      qc.invalidateQueries({ queryKey: ['mfa-factors'] })
    },
  })

  const disableMfaMutation = useMutation({
    mutationFn: async () => {
      if (!verifiedTotp) return
      const { error } = await supabase.auth.mfa.unenroll({ factorId: verifiedTotp.id })
      if (error) throw error
    },
    onSuccess: () => {
      setShowDisableMfaConfirm(false)
      qc.invalidateQueries({ queryKey: ['mfa-factors'] })
    },
  })

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      const reauthError = await verifyReauth(hasMfa, userEmail, deleteReauth)
      if (reauthError) throw new Error(reauthError)
      await deleteAccount(deleteConfirmInput)
    },
    onSuccess: async () => {
      await supabase.auth.signOut()
      navigate('/')
    },
  })

  const currentVisibility = profile?.profile_visibility ?? 'friends_only'

  return (
    <>
      {/* Header — the icon/heading only scale up to the desktop size when
          there's a close button making the page/drawer's case (a narrow
          inline column is still viewed on a wide screen, so sm: alone
          can't tell those two apart). */}
      <div className="flex flex-wrap items-center gap-4 sm:gap-6">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className={`text-gray-lighter shrink-0 ${onClose ? 'h-12 w-12 sm:h-20 sm:w-20' : 'h-10 w-10'}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <h1 className={`font-bold text-gray-lighter flex-1 min-w-[140px] ${onClose ? 'text-2xl sm:text-4xl' : 'text-xl'}`}>Settings</h1>
        {onClose && (
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold text-white transition-colors sm:px-5 sm:py-2.5"
            style={{ backgroundColor: '#7c1e4e' }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            {closeLabel}
          </button>
        )}
      </div>

      {/* Settings list */}
      <div className="flex flex-col gap-6 sm:gap-8">

      {installMethod && (
        <section className="panel-card p-5 sm:p-6">
          <SectionHeading icon={<InstallIcon />}>Install the app</SectionHeading>
          <InstallApp method={installMethod} />
        </section>
      )}

      {pastWrapped.length > 0 && (
        <section className="panel-card p-5 sm:p-6">
          <SectionHeading icon={<WrappedIcon />}>Past Wrapped</SectionHeading>
          <PastWrapped years={pastWrapped} />
        </section>
      )}

      <section className="panel-card p-5 sm:p-6">
        <SectionHeading icon={<AppearanceIcon />}>Appearance</SectionHeading>
        <div className="flex flex-col divide-y divide-white/10">

        {/* Hover highlight toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-5">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-base text-gray-light">Highlight Films on Hover</span>
            <p className="text-xs text-gray-muted mt-0.5">Make the film you're hovering over light up in a colour of your choice. Off leaves hover exactly as it is now.</p>
          </div>
          <button
            onClick={() => setHoverHighlightEnabled(!hoverHighlightEnabled)}
            data-tutorial-anchor="hover-highlight-toggle"
            className={['relative w-12 h-6 rounded-full transition-colors shrink-0', hoverHighlightEnabled ? 'bg-teal' : 'bg-white/20'].join(' ')}
            role="switch"
            aria-checked={hoverHighlightEnabled}
          >
            <span className={['absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', hoverHighlightEnabled ? 'translate-x-6' : ''].join(' ')} />
          </button>
        </div>

        {/* Highlight colour swatches — only shown once the toggle above is on */}
        {hoverHighlightEnabled && (
          <div className="flex flex-wrap items-center gap-3 py-5">
            <span className="text-sm text-gray-muted shrink-0">Highlight colour</span>
            <div className="flex flex-wrap gap-2.5" data-tutorial-anchor="hover-highlight-colors">
              {NEON_COLORS.map((c) => {
                const selected = hoverHighlightColor === c.value
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setHoverHighlightColor(c.value)}
                    title={c.name}
                    aria-label={c.name}
                    aria-pressed={selected}
                    className="h-8 w-8 rounded-full transition-transform hover:scale-110"
                    style={{
                      backgroundColor: c.value,
                      boxShadow: selected
                        ? `0 0 0 2px #160a2f, 0 0 0 4px ${c.value}, 0 0 10px 2px ${c.value}`
                        : `0 0 8px 1px ${c.value}99`,
                    }}
                  />
                )
              })}
            </div>
          </div>
        )}
        </div>
      </section>

      <section
        ref={streamingSectionRef}
        id="streaming-services-section"
        className={['panel-card p-5 sm:p-6 transition-shadow', highlightStreaming ? 'glow-pulse' : ''].join(' ')}
      >
        <SectionHeading icon={<StreamingIcon />}>Streaming Services</SectionHeading>
        <div className="flex flex-col gap-3">
          <p className="text-xs text-gray-muted">
            Pick what you subscribe to — used by the filter below to only show you films you can actually watch.
          </p>
          {streamingProvidersLoading ? (
            <div className="flex flex-wrap gap-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-[68px] w-20 animate-pulse rounded-xl bg-white/5" />
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {streamingProviders?.map((p) => {
                const selected = streamingProviderIds.includes(p.provider_id)
                return (
                  <button
                    key={p.provider_id}
                    type="button"
                    onClick={() => toggleStreamingProvider(p.provider_id)}
                    title={p.provider_name}
                    aria-pressed={selected}
                    className={[
                      'flex w-20 flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-colors',
                      selected ? 'border-teal bg-teal/10' : 'border-white/10 bg-white/5 hover:border-white/20',
                    ].join(' ')}
                  >
                    <div className="h-10 w-10 overflow-hidden rounded-lg bg-navy-card/60">
                      {p.logo_path ? (
                        <img
                          src={`https://image.tmdb.org/t/p/w92${p.logo_path}`}
                          alt=""
                          className="h-full w-full object-cover"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm text-gray-muted">
                          {p.provider_name[0]}
                        </div>
                      )}
                    </div>
                    <span className="line-clamp-2 text-center text-[10px] leading-tight text-gray-light">
                      {p.provider_name}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          {streamingProviderIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <div className="min-w-0 flex-1 pr-2">
                <span className="text-base text-gray-light">Only Show What I Can Stream</span>
                <p className="mt-0.5 text-xs text-gray-muted">
                  Filters For You and Movies of the Day down to films available on the services above. Most Popular This Week is never filtered — those are current/cinema titles, not all streaming yet.
                </p>
              </div>
              <button
                onClick={() => streamingFilterMutation.mutate(!streamingFilterMutation.currentValue(profile?.streaming_filter_enabled ?? false))}
                className={['relative w-12 h-6 rounded-full transition-colors shrink-0', profile?.streaming_filter_enabled ? 'bg-teal' : 'bg-white/20'].join(' ')}
                role="switch"
                aria-checked={profile?.streaming_filter_enabled ?? false}
              >
                <span className={['absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', profile?.streaming_filter_enabled ? 'translate-x-6' : ''].join(' ')} />
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="panel-card p-5 sm:p-6">
        <SectionHeading icon={<PrivacyIcon />}>Privacy</SectionHeading>
        <div className="flex flex-col divide-y divide-white/10">

        {/* Profile visibility */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-5">
          <span className="text-base text-gray-light">Decide Who sees your Profile</span>
          <div className="relative shrink-0">
            <select
              value={currentVisibility}
              onChange={(e) =>
                visibilityMutation.mutate(e.target.value as ProfileData['profile_visibility'])
              }
              className="appearance-none pl-4 pr-10 py-3 rounded-lg text-sm font-medium text-gray-lighter cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal/50 transition-colors"
              style={{ backgroundColor: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}
            >
              <option className="custom-option" value="no_one">No one</option>
              <option className="custom-option" value="friends_only">Friends only</option>
              <option className="custom-option" value="everyone">Everyone</option>
            </select>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-muted">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </div>
        </div>

        {/* Hide recent movies */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-5">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-base text-gray-light">Hide recent Movies</span>
            <p className="text-xs text-gray-muted mt-0.5">Prevents your recently watched movies from appearing in friends' activity feeds</p>
          </div>
          <button
            onClick={() => hideRecentMutation.mutate(!hideRecentMutation.currentValue(profile?.hide_recent_movies ?? false))}
            className={['relative w-12 h-6 rounded-full transition-colors shrink-0', profile?.hide_recent_movies ? 'bg-teal' : 'bg-white/20'].join(' ')}
            role="switch"
            aria-checked={profile?.hide_recent_movies ?? false}
          >
            <span className={['absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', profile?.hide_recent_movies ? 'translate-x-6' : ''].join(' ')} />
          </button>
        </div>

        {/* Hide friends list */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-5">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-base text-gray-light">Hide my Friends List</span>
            <p className="text-xs text-gray-muted mt-0.5">Keeps who you're friends with off your profile for anyone who visits it</p>
          </div>
          <button
            onClick={() => hideFriendsMutation.mutate(!hideFriendsMutation.currentValue(profile?.hide_friends_list ?? false))}
            className={['relative w-12 h-6 rounded-full transition-colors shrink-0', profile?.hide_friends_list ? 'bg-teal' : 'bg-white/20'].join(' ')}
            role="switch"
            aria-checked={profile?.hide_friends_list ?? false}
          >
            <span className={['absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', profile?.hide_friends_list ? 'translate-x-6' : ''].join(' ')} />
          </button>
        </div>
        </div>
      </section>

      <section className="panel-card p-5 sm:p-6">
        <SectionHeading icon={<NotificationsIcon />}>Notifications</SectionHeading>
        <div className="flex flex-col divide-y divide-white/10">

        {/* Mute recommendation alerts */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-5">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-base text-gray-light">Mute Recommendation Alerts</span>
            <p className="text-xs text-gray-muted mt-0.5">Stop notifying you when friends recommend a movie to you</p>
          </div>
          <button
            onClick={() => muteRecommendationsMutation.mutate(!muteRecommendationsMutation.currentValue(profile?.mute_recommendations ?? false))}
            className={['relative w-12 h-6 rounded-full transition-colors shrink-0', profile?.mute_recommendations ? 'bg-teal' : 'bg-white/20'].join(' ')}
            role="switch"
            aria-checked={profile?.mute_recommendations ?? false}
          >
            <span className={['absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', profile?.mute_recommendations ? 'translate-x-6' : ''].join(' ')} />
          </button>
        </div>

        {/* Mute friend request alerts */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-5">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-base text-gray-light">Mute Friend Request Alerts</span>
            <p className="text-xs text-gray-muted mt-0.5">Stop notifying you when someone sends you a friend request</p>
          </div>
          <button
            onClick={() => muteFriendRequestsMutation.mutate(!muteFriendRequestsMutation.currentValue(profile?.mute_friend_requests ?? false))}
            className={['relative w-12 h-6 rounded-full transition-colors shrink-0', profile?.mute_friend_requests ? 'bg-teal' : 'bg-white/20'].join(' ')}
            role="switch"
            aria-checked={profile?.mute_friend_requests ?? false}
          >
            <span className={['absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', profile?.mute_friend_requests ? 'translate-x-6' : ''].join(' ')} />
          </button>
        </div>
        </div>
      </section>

      <section className="panel-card p-5 sm:p-6">
        <SectionHeading icon={<SecurityIcon />}>Security</SectionHeading>
        <div className="flex flex-col divide-y divide-white/10">

        {/* Two-factor authentication */}
        <div className="flex flex-col gap-3 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 pr-2">
              <span className="text-base text-gray-light">Two-Factor Authentication</span>
              <p className="text-xs text-gray-muted mt-0.5">
                {hasMfa
                  ? 'Enabled — an authenticator code is required to sign in and to change sensitive account settings.'
                  : 'Add an authenticator app as a second sign-in step, for stronger account protection.'}
              </p>
            </div>
            {hasMfa ? (
              <button
                onClick={() => setShowDisableMfaConfirm(true)}
                className="px-5 py-2 rounded-full border border-white/15 text-sm text-gray-light hover:bg-white/5 transition-colors shrink-0"
              >
                Disable
              </button>
            ) : !enrolling ? (
              <button
                onClick={startMfaEnroll}
                className="px-5 py-2 rounded-full border border-white/15 text-sm text-gray-light hover:bg-white/5 transition-colors shrink-0"
              >
                Enable
              </button>
            ) : null}
          </div>

          {enrollError && <p className="text-xs text-red-400">{enrollError}</p>}

          {enrolling && enrollQr && (
            <div className="flex flex-col gap-3 rounded-lg border border-white/10 bg-navy-card/40 p-4 sm:flex-row sm:items-start">
              <img
                src={enrollQr}
                alt="Authenticator QR code"
                className="h-32 w-32 shrink-0 self-center rounded bg-white p-1.5 sm:self-start"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="text-xs text-gray-muted">
                  Scan this with an authenticator app (Google Authenticator, Authy, 1Password…), or enter the code manually:
                </p>
                {enrollSecret && (
                  <code className="break-all rounded bg-black/30 px-2 py-1 text-xs text-gray-light">{enrollSecret}</code>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={enrollCode}
                    onChange={(e) => setEnrollCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-digit code"
                    className="input-base w-32 text-center tracking-[0.3em]"
                  />
                  <button
                    onClick={() => enrollMutation.mutate()}
                    disabled={enrollCode.length !== 6 || enrollMutation.isPending}
                    className="px-5 py-2 rounded-full bg-teal text-navy text-sm font-semibold hover:bg-teal-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {enrollMutation.isPending ? 'Verifying…' : 'Verify & Enable'}
                  </button>
                  <button
                    onClick={cancelMfaEnroll}
                    className="px-5 py-2 rounded-full border border-white/15 text-sm text-gray-light hover:bg-white/5 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
                {enrollMutation.isError && (
                  <p className="text-xs text-red-400">
                    {(enrollMutation.error as { message?: string })?.message ?? 'Invalid code. Please try again.'}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
        </div>
      </section>

      <section className="panel-card p-5 sm:p-6">
        <SectionHeading icon={<AccountIcon />}>Account</SectionHeading>
        <div className="flex flex-col divide-y divide-white/10">

        {/* Change email */}
        <div className="flex flex-col gap-2 py-5">
          <span className="text-base text-gray-light">Change Email</span>
          <div className="flex flex-wrap gap-2">
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="New email address"
              autoComplete="email"
              className="input-base flex-1 min-w-[200px]"
            />
          </div>
          <div className="max-w-xs">
            <ReauthField hasMfa={hasMfa} value={emailReauth} onChange={setEmailReauth} />
          </div>
          <div>
            <button
              onClick={handleUpdateEmail}
              disabled={!newEmail.trim() || !emailReauth || emailMutation.isPending}
              className="px-5 py-2 rounded-full border border-white/15 text-sm text-gray-light hover:bg-white/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {emailMutation.isPending ? 'Updating…' : 'Update Email'}
            </button>
          </div>
          {emailMutation.isSuccess && (
            <p className="text-xs text-teal">Confirmation link sent to your new email — check your inbox to finish the change.</p>
          )}
          {emailMutation.isError && (
            <p className="text-xs text-red-400">
              {(emailMutation.error as { message?: string })?.message ?? 'Failed to update email. Please try again.'}
            </p>
          )}
        </div>

        {/* Change password */}
        <div className="flex flex-col gap-2 py-5">
          <span className="text-base text-gray-light">Change Password</span>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); setPasswordMismatch(false); setPasswordPolicyError(null) }}
              placeholder="New password"
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              className="input-base flex-1 min-w-[160px]"
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setPasswordMismatch(false) }}
              maxLength={PASSWORD_MAX_LENGTH}
              placeholder="Confirm new password"
              autoComplete="new-password"
              className="input-base flex-1 min-w-[160px]"
            />
          </div>
          <p className="text-xs text-gray-muted">{PASSWORD_HINT}</p>
          <div className="max-w-xs">
            {/* Always the real password here — GoTrue validates current_password server-side
                regardless of MFA, so a TOTP code wouldn't satisfy it. */}
            <ReauthField hasMfa={false} value={passwordReauth} onChange={setPasswordReauth} />
          </div>
          <div>
            <button
              onClick={handleUpdatePassword}
              disabled={!newPassword || !confirmPassword || !passwordReauth || passwordMutation.isPending}
              className="px-5 py-2 rounded-full border border-white/15 text-sm text-gray-light hover:bg-white/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {passwordMutation.isPending ? 'Updating…' : 'Update Password'}
            </button>
          </div>
          {passwordPolicyError && <p className="text-xs text-red-400">{passwordPolicyError}</p>}
          {passwordMismatch && <p className="text-xs text-red-400">Passwords don't match.</p>}
          {passwordMutation.isSuccess && <p className="text-xs text-teal">Password updated successfully.</p>}
          {passwordMutation.isError && (
            <p className="text-xs text-red-400">
              {(passwordMutation.error as { message?: string })?.message ?? 'Failed to update password. Please try again.'}
            </p>
          )}
        </div>

        {/* Logout */}
        <div className="flex items-center py-5">
          <button
            onClick={() => setShowSignOutConfirm(true)}
            className="text-base text-gray-light hover:text-red-400 transition-colors"
          >
            Logout
          </button>
        </div>
        </div>
      </section>

      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1">
        <Link to="/about" onClick={onClose} className="text-sm text-gray-muted hover:text-gray-lighter transition-colors">
          About {BRAND.name} &amp; TMDB attribution
        </Link>
        <Link to="/privacy" onClick={onClose} className="text-sm text-gray-muted hover:text-gray-lighter transition-colors">
          Privacy Policy
        </Link>
        <Link to="/terms" onClick={onClose} className="text-sm text-gray-muted hover:text-gray-lighter transition-colors">
          Terms of Use
        </Link>
      </div>

      <section className="panel-card border-red-500/20 p-5 sm:p-6">
        <SectionHeading icon={<DangerIcon />} tone="red">Danger Zone</SectionHeading>
        <div className="flex items-center">
          <button
            onClick={() => { setDeleteConfirmInput(''); setDeleteReauth(''); setShowDeleteConfirm(true) }}
            className="text-base text-red-400 hover:text-red-300 transition-colors"
          >
            Delete Account
          </button>
        </div>
      </section>

      </div>

      {/* Sign-out confirmation dialog */}
      {showSignOutConfirm && (
        <ConfirmOverlay onDismiss={() => setShowSignOutConfirm(false)}>
            <p className="text-base font-semibold text-gray-lighter">Sign out of {BRAND.name}?</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowSignOutConfirm(false)}
                className="px-5 py-2 rounded-full border border-white/15 text-sm text-gray-light hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSignOut}
                className="px-5 py-2 rounded-full bg-pink-brand hover:bg-pink-brand/80 text-sm text-white font-semibold transition-colors"
              >
                Sign Out
              </button>
            </div>
        </ConfirmOverlay>
      )}

      {/* Delete account confirmation dialog */}
      {showDeleteConfirm && (
        <ConfirmOverlay onDismiss={() => { if (!deleteAccountMutation.isPending) setShowDeleteConfirm(false) }}>
            <div className="flex flex-col gap-1.5">
              <p className="text-base font-semibold text-red-400">Delete Account</p>
              <p className="text-sm text-gray-muted">
                This will permanently delete your account, all your reviews, watchlist, friends, and every other piece of data. This cannot be undone.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-gray-muted uppercase tracking-wide">
                Type your username <span className="normal-case text-gray-lighter font-semibold">({profile?.username})</span> to confirm
              </label>
              <input
                type="text"
                value={deleteConfirmInput}
                onChange={(e) => setDeleteConfirmInput(e.target.value)}
                placeholder={profile?.username ?? ''}
                autoComplete="off"
                className="input-base"
                disabled={deleteAccountMutation.isPending}
              />
            </div>
            <ReauthField hasMfa={hasMfa} value={deleteReauth} onChange={setDeleteReauth} />
            {deleteAccountMutation.isError && (
              <p className="text-xs text-red-400">
                {(deleteAccountMutation.error as { response?: { data?: { error?: string } }; message?: string })?.response?.data?.error
                  ?? (deleteAccountMutation.error as { message?: string })?.message
                  ?? 'Something went wrong. Please try again.'}
              </p>
            )}
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deleteAccountMutation.isPending}
                className="px-5 py-2 rounded-full border border-white/15 text-sm text-gray-light hover:bg-white/5 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteAccountMutation.mutate()}
                disabled={deleteConfirmInput !== profile?.username || !deleteReauth || deleteAccountMutation.isPending}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-sm text-white font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {deleteAccountMutation.isPending ? 'Deleting…' : 'Delete Forever'}
              </button>
            </div>
        </ConfirmOverlay>
      )}

      {/* Disable 2FA confirmation dialog */}
      {showDisableMfaConfirm && (
        <ConfirmOverlay onDismiss={() => { if (!disableMfaMutation.isPending) setShowDisableMfaConfirm(false) }}>
            <div className="flex flex-col gap-1.5">
              <p className="text-base font-semibold text-red-400">Disable Two-Factor Authentication?</p>
              <p className="text-sm text-gray-muted">
                Your account will only be protected by your password. You can re-enable it any time.
              </p>
            </div>
            {disableMfaMutation.isError && (
              <p className="text-xs text-red-400">
                {(disableMfaMutation.error as { message?: string })?.message ?? 'Something went wrong. Please try again.'}
              </p>
            )}
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDisableMfaConfirm(false)}
                disabled={disableMfaMutation.isPending}
                className="px-5 py-2 rounded-full border border-white/15 text-sm text-gray-light hover:bg-white/5 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => disableMfaMutation.mutate()}
                disabled={disableMfaMutation.isPending}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-sm text-white font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {disableMfaMutation.isPending ? 'Disabling…' : 'Disable'}
              </button>
            </div>
        </ConfirmOverlay>
      )}
    </>
  )
}
