import { ArrowLeft, ArrowRight, UserPlus } from 'lucide-react'
import type { FormEvent } from 'react'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import type { CircleRelationship } from '@/domain'
import { useStore } from '@/data'
import { AnswerTile, AnswerTileGroup, Button } from '@/ui'
import { RELATIONSHIPS, relationshipIcons } from './consent'
import type { CircleScreenProps } from './MyCircle'
import { useKeepSearch } from './navigation'
import { BackButton, PhoneScreen } from './parts'
import { circleStrings } from './strings'

const t = circleStrings.mine
const STEPS = 3

/**
 * Add someone, one question per screen: who they are, their name, their number.
 * They join with nothing shared; she turns each choice on afterwards.
 */
export function AddPerson({ mother, setFlash }: CircleScreenProps) {
  const keep = useKeepSearch()
  const navigate = useNavigate()
  const store = useStore()
  const [step, setStep] = useState(0)
  const [relationship, setRelationship] = useState<CircleRelationship | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const inputId = useId()
  const errorId = useId()

  function go(next: number) {
    setError(null)
    setStep(next)
  }

  function onName(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError(t.nameMissing)
    go(2)
  }

  async function onPhone(e: FormEvent) {
    e.preventDefault()
    if (!phone.trim()) return setError(t.phoneMissing)
    if (!relationship || saving) return
    setSaving(true)
    try {
      const member = await store.addCircleMember({ motherId: mother.id, name, relationship, phone })
      setFlash({ message: t.added(member.name), path: `/mother/circle/${member.id}` })
      void navigate(keep(`/mother/circle/${member.id}`), { replace: true })
    } catch (err) {
      console.error(`circle: could not add "${name.trim()}" to ${mother.id}'s circle`, err)
      setError(err instanceof Error ? err.message : String(err))
      setSaving(false)
    }
  }

  const back =
    step === 0 ? (
      <BackButton fallback={keep('/mother/circle')} label={t.cancel} />
    ) : (
      <button
        type="button"
        onClick={() => go(step - 1)}
        className="-ml-2 inline-flex min-h-tap items-center gap-2 self-start rounded-button px-2 pr-4 text-lead font-semibold text-ink"
      >
        <ArrowLeft aria-hidden="true" size={24} className="shrink-0" />
        {t.back}
      </button>
    )

  const input = 'min-h-tap w-full rounded-button border-2 border-line bg-card px-4 text-lead text-ink placeholder:text-muted focus:border-ink'

  return (
    <PhoneScreen>
      <div className="flex items-center justify-between gap-3">
        {back}
        <p className="text-body text-muted">{t.addSteps(step + 1, STEPS)}</p>
      </div>

      {step === 0 && (
        <>
          <h1 className="font-heading text-title">{t.addWho}</h1>
          <AnswerTileGroup label={t.addWho} hideLabel>
            {RELATIONSHIPS.map((r) => (
              <AnswerTile
                key={r}
                label={t.relationship[r]}
                icon={relationshipIcons[r]}
                selected={relationship === r}
                onClick={() => {
                  setRelationship(r)
                  go(1)
                }}
              />
            ))}
          </AnswerTileGroup>
        </>
      )}

      {step === 1 && (
        <form onSubmit={onName} className="flex flex-col gap-4" noValidate>
          <h1 className="font-heading text-title">
            <label htmlFor={inputId}>{t.addName}</label>
          </h1>
          <input
            id={inputId}
            className={input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="next"
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            autoFocus
          />
          {error && (
            <p id={errorId} role="alert" className="text-body font-semibold text-ink">
              {error}
            </p>
          )}
          <Button type="submit" fullWidth icon={ArrowRight}>
            {t.next}
          </Button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={(e) => void onPhone(e)} className="flex flex-col gap-4" noValidate>
          <h1 className="font-heading text-title">
            <label htmlFor={inputId}>{t.addPhone(name.trim())}</label>
          </h1>
          <input
            id={inputId}
            className={input}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={!!error}
            aria-describedby={error ? errorId : `${inputId}-note`}
            autoFocus
          />
          <p id={`${inputId}-note`} className="text-body text-muted">
            {t.phoneNote}
          </p>
          {error && (
            <p id={errorId} role="alert" className="text-body font-semibold text-ink">
              {error}
            </p>
          )}
          <Button type="submit" fullWidth icon={UserPlus} disabled={saving}>
            {t.addConfirm(name.trim())}
          </Button>
        </form>
      )}
    </PhoneScreen>
  )
}
