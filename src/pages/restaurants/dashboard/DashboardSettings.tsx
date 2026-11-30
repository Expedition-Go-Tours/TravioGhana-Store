import { useEffect, useState, type FormEvent } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  Crown,
  ExternalLink,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { useUpdateOwnRestaurantVenue } from '../../../hooks/useRestaurantActions'
import {
  dashboardError,
  useTransferVenueOwnership,
  useVenueTeam,
  type DashboardSession,
} from '../../../hooks/useRestaurantDashboard'
import {
  DashboardPageHeader,
  InfoNote,
  StatusBadge,
} from './components'

const EDITABLE_STATUSES = ['ACTIVE', 'PAUSED'] as const
type EditableStatus = (typeof EDITABLE_STATUSES)[number]

function isEditableStatus(value: string): value is EditableStatus {
  return (EDITABLE_STATUSES as readonly string[]).includes(value)
}

function roleLabel(role: DashboardSession['membership']['role']): string {
  return role.charAt(0) + role.slice(1).toLowerCase()
}

export default function DashboardSettings() {
  const { slug = '' } = useParams<{ slug: string }>()
  const session = useOutletContext<DashboardSession>()
  const update = useUpdateOwnRestaurantVenue(slug)
  const original = session.venue.status
  const [status, setStatus] = useState<EditableStatus | null>(
    isEditableStatus(original) ? original : null,
  )
  const [savedStatus, setSavedStatus] = useState<EditableStatus | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'saved' | 'error'; text: string } | null>(null)

  const canManageIntegrations = session.permissions.includes('integrations.manage')
  const canTransfer = session.permissions.includes('venue.transfer')
  const dirty = status != null && status !== original && status !== savedStatus

  const [transferOpen, setTransferOpen] = useState(false)
  const [transferMemberId, setTransferMemberId] = useState('')
  const [transferConfirmation, setTransferConfirmation] = useState('')
  const [transferError, setTransferError] = useState<string | null>(null)
  const team = useVenueTeam(slug, canTransfer && transferOpen)
  const transfer = useTransferVenueOwnership(slug)

  const eligibleMembers = (team.data?.members ?? []).filter(
    (member) => member.status === 'ACTIVE' && member.id !== session.membership.id,
  )
  const selectedMember = eligibleMembers.find((member) => member.id === transferMemberId)
  const selectedMemberName =
    selectedMember?.user?.name || selectedMember?.user?.email || 'that team member'
  const transferConfirmed =
    Boolean(selectedMember) &&
    transferConfirmation.trim().length > 0 &&
    transferConfirmation.trim() === session.venue.name.trim()

  useEffect(() => {
    if (!transferOpen) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !transfer.isPending) setTransferOpen(false)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [transferOpen, transfer.isPending])

  const changeStatus = (next: EditableStatus) => {
    setStatus(next)
    setFeedback(null)
  }

  const save = () => {
    if (!status) return
    update.mutate(
      { status },
      {
        onSuccess: () => {
          setSavedStatus(status)
          const message = status === 'ACTIVE' ? 'Listing is live again.' : 'Listing paused.'
          setFeedback({ tone: 'saved', text: `Saved. ${message}` })
          toast.success(message)
        },
        onError: (error) => {
          const message = dashboardError(error)
          setFeedback({ tone: 'error', text: message })
          toast.error(message)
        },
      },
    )
  }

  const openTransfer = () => {
    setTransferMemberId('')
    setTransferConfirmation('')
    setTransferError(null)
    setTransferOpen(true)
  }

  const confirmTransfer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!transferMemberId || !transferConfirmed || transfer.isPending) return
    transfer.mutate(transferMemberId, {
      onSuccess: () => {
        toast.success(`${selectedMemberName} is now the owner.`)
        setTransferOpen(false)
        setTransferMemberId('')
        setTransferConfirmation('')
        setTransferError(null)
      },
      onError: (error) => setTransferError(dashboardError(error)),
    })
  }

  return (
    <div className="rd-settings">
      <DashboardPageHeader
        eyebrow={session.venue.name}
        title="Listing settings"
        description="Manage visibility, connected accounts and ownership for this restaurant."
        actions={
          <span className="rd-settings-access-chip">
            <ShieldCheck size={13} /> {roleLabel(session.membership.role)} ·{' '}
            {session.permissions.length} permissions
          </span>
        }
      />

      <div className="rd-settings-stack">
        <section className="rd-settings-card" aria-labelledby="rd-visibility-title">
          <header className="rd-settings-card__head">
            <div>
              <span className="rd-settings-card__kicker">Listing controls</span>
              <h2 id="rd-visibility-title">Visibility</h2>
              <p>Control whether diners can find this listing on Travio.</p>
            </div>
            <StatusBadge status={session.venue.status} />
          </header>

          <div className="rd-settings-card__body">
            <div className="rd-settings-options">
              <label
                className={`rd-settings-option${status === 'ACTIVE' ? ' is-selected' : ''}`}
              >
                <input
                  className="rd-settings-option__radio"
                  type="radio"
                  name="venue-status"
                  checked={status === 'ACTIVE'}
                  disabled={!isEditableStatus(original) || update.isPending}
                  onChange={() => changeStatus('ACTIVE')}
                />
                <span className="rd-settings-option__copy">
                  <strong>Live on Travio</strong>
                  <span>Diners can find the listing, its menu and its reviews.</span>
                </span>
              </label>
              <label
                className={`rd-settings-option${status === 'PAUSED' ? ' is-selected' : ''}`}
              >
                <input
                  className="rd-settings-option__radio"
                  type="radio"
                  name="venue-status"
                  checked={status === 'PAUSED'}
                  disabled={!isEditableStatus(original) || update.isPending}
                  onChange={() => changeStatus('PAUSED')}
                />
                <span className="rd-settings-option__copy">
                  <strong>Paused</strong>
                  <span>The listing leaves public results. You can still edit everything here.</span>
                </span>
              </label>
            </div>

            {!isEditableStatus(original) && (
              <InfoNote>
                This listing is {original.toLowerCase()}. Draft and closed listings can only be
                changed by the Travio team.
              </InfoNote>
            )}

            <p className="rd-settings-audit-note">
              <ShieldCheck size={13} /> Edits are logged for the Travio team.
            </p>
          </div>

          <footer className="rd-settings-card__foot">
            <span
              className={`rd-settings-feedback${feedback ? ` rd-settings-feedback--${feedback.tone}` : ''}`}
              aria-live="polite"
            >
              {feedback ? (
                <>
                  {feedback.tone === 'saved' ? <Check size={14} /> : <AlertCircle size={14} />}
                  {feedback.text}
                </>
              ) : (
                'Visibility changes take effect as soon as you save.'
              )}
            </span>
            <button
              type="button"
              className="rd-button rd-button--primary"
              disabled={!dirty || update.isPending}
              onClick={save}
            >
              {update.isPending ? <LoaderCircle size={15} className="rd-spin" /> : <Check size={15} />}
              {update.isPending ? 'Saving…' : 'Save changes'}
            </button>
          </footer>
        </section>

        <section className="rd-settings-card" aria-labelledby="rd-integrations-title">
          <header className="rd-settings-card__head">
            <div>
              <span className="rd-settings-card__kicker">Integrations</span>
              <h2 id="rd-integrations-title">Connected accounts</h2>
              <p>Optional tools for managing your reputation.</p>
            </div>
            <span className="rd-settings-owner-chip">
              <LockKeyhole size={12} /> Owner only
            </span>
          </header>

          <div className="rd-settings-card__body">
            {canManageIntegrations ? (
              <div className="rd-settings-integration">
                <span className="rd-settings-integration__mark">TA</span>
                <div className="rd-settings-integration__copy">
                  <div className="rd-settings-integration__title">
                    <strong>Tripadvisor</strong>
                    <span className="rd-settings-status-off">Not enabled</span>
                  </div>
                  <p>
                    Optional replies and reports. Listing content, photos, hours and menus stay on
                    Travio, so Tripadvisor never becomes the source of truth.
                  </p>
                </div>
                <button type="button" className="rd-button rd-button--secondary" disabled>
                  <LockKeyhole size={14} /> Available soon
                </button>
              </div>
            ) : (
              <InfoNote>Only the owner can manage connected accounts.</InfoNote>
            )}
          </div>
        </section>

        <section className="rd-settings-card" aria-labelledby="rd-ownership-title">
          <header className="rd-settings-card__head">
            <div>
              <span className="rd-settings-card__kicker">Team control</span>
              <h2 id="rd-ownership-title">Ownership</h2>
              <p>Decide who has final control of this listing.</p>
            </div>
            <span className="rd-settings-owner-chip">
              <LockKeyhole size={12} /> Owner only
            </span>
          </header>

          <div className="rd-settings-card__body">
            {canTransfer ? (
              <div className="rd-settings-danger">
                <span className="rd-settings-danger__icon">
                  <Crown size={17} />
                </span>
                <div className="rd-settings-danger__copy">
                  <strong>Transfer ownership</strong>
                  <p>Hand this listing to another active team member. You keep manager access.</p>
                </div>
                <div className="rd-settings-danger__actions">
                  <Link className="rd-button rd-button--quiet" to={`/restaurants/${slug}/manage/team`}>
                    Open team
                  </Link>
                  <button
                    type="button"
                    className="rd-button rd-settings-button--danger"
                    onClick={openTransfer}
                  >
                    <Crown size={14} /> Transfer ownership
                  </button>
                </div>
              </div>
            ) : (
              <InfoNote>Only the owner can transfer this restaurant.</InfoNote>
            )}
          </div>
        </section>

        <section className="rd-settings-card" aria-labelledby="rd-access-title">
          <header className="rd-settings-card__head">
            <div>
              <span className="rd-settings-card__kicker">Help</span>
              <h2 id="rd-access-title">Access &amp; help</h2>
              <p>A quick summary of your role and the tools available to you.</p>
            </div>
          </header>

          <div className="rd-settings-card__body rd-settings-access">
            <div>
              <strong>Your access</strong>
              <p>
                {roleLabel(session.membership.role)} · {session.permissions.length} permissions
              </p>
            </div>
            <div className="rd-settings-access__links">
              <Link className="rd-button rd-button--secondary" to={`/restaurants/${slug}/manage/team`}>
                Team &amp; access
              </Link>
              <a
                className="rd-button rd-button--quiet"
                href={`/restaurants/${slug}`}
                target="_blank"
                rel="noreferrer"
              >
                Public listing <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </section>
      </div>

      {transferOpen && (
        <div
          className="rd-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rd-transfer-title"
        >
          <button
            className="rd-modal__scrim"
            type="button"
            aria-label="Close transfer dialog"
            disabled={transfer.isPending}
            onClick={() => setTransferOpen(false)}
          />
          <form className="rd-modal__card rd-settings-transfer" onSubmit={confirmTransfer}>
            <h2 id="rd-transfer-title">Transfer ownership</h2>
            <p>
              Choose an active team member to take over <strong>{session.venue.name}</strong>. This
              change takes effect immediately.
            </p>

            <ul className="rd-settings-transfer__list">
              <li>
                <Check size={14} /> The new owner gets full control of this listing.
              </li>
              <li>
                <Check size={14} /> You become a manager and lose owner-only controls.
              </li>
              <li>
                <Check size={14} /> Only the new owner can transfer it back later.
              </li>
            </ul>

            {team.isPending ? (
              <LoaderCircle size={18} className="rd-spin" />
            ) : team.isError ? (
              <div className="rd-settings-transfer__error" role="alert">
                <span>Could not load your team: {dashboardError(team.error)}</span>
                <button type="button" className="rd-button rd-button--quiet" onClick={() => void team.refetch()}>
                  Try again
                </button>
              </div>
            ) : eligibleMembers.length === 0 ? (
              <div className="rd-settings-transfer__notice">
                <AlertCircle size={16} />
                <span>
                  Invite a manager first. There is no other active team member to transfer to.
                </span>
                <Link to={`/restaurants/${slug}/manage/team`} onClick={() => setTransferOpen(false)}>
                  Open team
                </Link>
              </div>
            ) : (
              <div className="rd-settings-transfer__fields">
                <label className="rd-field">
                  New owner
                  <select
                    value={transferMemberId}
                    autoFocus
                    disabled={transfer.isPending}
                    onChange={(event) => {
                      setTransferMemberId(event.target.value)
                      setTransferError(null)
                    }}
                  >
                    <option value="">Select a team member</option>
                    {eligibleMembers.map((member) => {
                      const name = member.user?.name || member.user?.email || 'Team member'
                      const detail = member.user?.email ? ` — ${member.user.email}` : ''
                      return (
                        <option key={member.id} value={member.id}>
                          {name}
                          {detail} · {roleLabel(member.role)}
                        </option>
                      )
                    })}
                  </select>
                </label>

                <label className="rd-field">
                  <span className="rd-field__label">
                    Type <strong>{session.venue.name}</strong> to confirm
                  </span>
                  <input
                    value={transferConfirmation}
                    autoComplete="off"
                    disabled={transfer.isPending}
                    placeholder={session.venue.name}
                    onChange={(event) => {
                      setTransferConfirmation(event.target.value)
                      setTransferError(null)
                    }}
                  />
                </label>
              </div>
            )}

            {transferError && (
              <div className="rd-settings-transfer__error" role="alert">
                <AlertCircle size={15} /> {transferError}
              </div>
            )}

            <div className="rd-modal__actions">
              <button
                type="button"
                className="rd-button rd-button--quiet"
                disabled={transfer.isPending}
                onClick={() => setTransferOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rd-button rd-button--danger"
                disabled={!transferConfirmed || transfer.isPending}
              >
                {transfer.isPending ? <LoaderCircle size={15} className="rd-spin" /> : <Crown size={15} />}
                {transfer.isPending ? 'Transferring…' : 'Transfer ownership'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
