import { Check, ChevronRight, UserMinus, X } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import type { CircleMember, Mother, Nurse } from '@/domain'
import { CIRCLE_MESSAGE_TEMPLATES, circleMemberById, firstName, nurseById, useSnapshot, useStore } from '@/data'
import { AnswerTile, AnswerTileGroup, Avatar } from '@/ui'
import { CONSENT_CHOICES, choiceBySlug, relationshipIcons, type ConsentKey } from './consent'
import type { CircleScreenProps } from './MyCircle'
import { useGoBack, useKeepSearch } from './navigation'
import { NUDGE_SETTINGS, nudgeText } from './nudges'
import { BackButton, Flash, OnOff, PhoneScreen, TextBubble } from './parts'
import { circleStrings } from './strings'

const t = circleStrings.mine

/** The person, if they are in this mother's circle. */
function usePerson(mother: Mother): CircleMember | undefined {
  const { memberId } = useParams()
  const member = circleMemberById(useSnapshot(), memberId ?? '')
  return member?.motherId === mother.id ? member : undefined
}

/** One person: their four choices, each a row that opens its own one-question screen. */
export function PersonPage({ mother, flash }: CircleScreenProps) {
  const keep = useKeepSearch()
  const member = usePerson(mother)
  if (!member) return <Navigate to={keep('/mother/circle')} replace />
  const RelIcon = relationshipIcons[member.relationship]

  return (
    <PhoneScreen>
      <BackButton fallback={keep('/mother/circle')} label={t.heading} />
      <header className="flex items-center gap-4">
        <Avatar name={member.name} tone="sage" className="size-14 text-heading" />
        <div className="flex min-w-0 flex-col">
          <h1 className="font-heading text-title break-words">{member.name}</h1>
          <p className="flex items-center gap-2 text-body text-muted">
            <RelIcon aria-hidden="true" size={18} className="shrink-0" />
            {t.relationship[member.relationship]}
          </p>
        </div>
      </header>
      <Flash note={flash} />
      <ul className="flex flex-col gap-3">
        {CONSENT_CHOICES.map(({ key, slug, icon: Icon }) => (
          <li key={key}>
            <Link
              to={keep(`/mother/circle/${member.id}/${slug}`)}
              className="flex min-h-20 items-center gap-4 rounded-tile border-2 border-line bg-card px-4 py-3 text-ink hover:border-muted"
            >
              <Icon aria-hidden="true" size={28} className="shrink-0" />
              <span className="min-w-0 flex-1 text-lead font-semibold">{t.choices[key].row(member.name)}</span>
              <OnOff on={member.consent[key]} />
              <ChevronRight aria-hidden="true" size={22} className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <Link
        to={keep(`/mother/circle/${member.id}/remove`)}
        className="inline-flex min-h-tap items-center justify-center gap-2 self-center rounded-button px-4 text-lead font-semibold text-ink underline underline-offset-4"
      >
        <UserMinus aria-hidden="true" size={22} className="shrink-0" />
        {t.remove(member.name)}
      </Link>
    </PhoneScreen>
  )
}

/** One choice for one person: a question, Yes or No, and exactly what they would see. */
export function ChoicePage({ mother, setFlash }: CircleScreenProps) {
  const keep = useKeepSearch()
  const goBack = useGoBack()
  const store = useStore()
  const snapshot = useSnapshot()
  const member = usePerson(mother)
  const { choice: slug } = useParams()
  const choice = choiceBySlug(slug)
  if (!member) return <Navigate to={keep('/mother/circle')} replace />
  if (!choice) return <Navigate to={keep(`/mother/circle/${member.id}`)} replace />

  const { key, icon: Icon } = choice
  const words = t.choices[key]
  const current = member.consent[key]
  const nurse = nurseById(snapshot, mother.nurseId)
  const back = keep(`/mother/circle/${member.id}`)

  async function choose(on: boolean) {
    if (!member) return
    if (on !== current) await store.updateCircleConsent({ memberId: member.id, consent: { [key]: on } })
    setFlash({ message: t.saved(words.row(member.name), on), path: `/mother/circle/${member.id}` })
    goBack(back)
  }

  return (
    <PhoneScreen>
      <BackButton fallback={back} label={member.name} />
      <header className="flex flex-col gap-3">
        <span className="grid size-16 place-items-center rounded-full bg-card text-ink shadow-soft">
          <Icon aria-hidden="true" size={32} />
        </span>
        <h1 className="font-heading text-title">{words.question(member.name)}</h1>
        <p className="text-body text-muted">{words.detail(daysFor(key))}</p>
      </header>
      <AnswerTileGroup label={words.question(member.name)} hideLabel>
        <AnswerTile label={t.yes} icon={Check} selected={current} onClick={() => void choose(true)} />
        <AnswerTile label={t.no} icon={X} selected={!current} onClick={() => void choose(false)} />
      </AnswerTileGroup>
      <section aria-labelledby="preview-label" className="flex flex-col gap-2">
        <h2 id="preview-label" className="text-body font-semibold text-ink">
          {t.previewLabel(member.name)}
        </h2>
        <TextBubble text={previewFor(key, mother, member, nurse)} />
        {key === 'shareMood' && <p className="text-body text-muted">{t.nurseAlways}</p>}
      </section>
    </PhoneScreen>
  )
}

/** Remove one person: one question, two big answers. */
export function RemovePage({ mother, setFlash }: CircleScreenProps) {
  const keep = useKeepSearch()
  const goBack = useGoBack()
  const store = useStore()
  const member = usePerson(mother)
  if (!member) return <Navigate to={keep('/mother/circle')} replace />
  const back = keep(`/mother/circle/${member.id}`)

  async function remove() {
    if (!member) return
    await store.removeCircleMember({ memberId: member.id })
    setFlash({ message: t.removed(member.name), path: '/mother/circle' })
    goBack(keep('/mother/circle'))
  }

  return (
    <PhoneScreen>
      <BackButton fallback={back} label={member.name} />
      <header className="flex flex-col gap-3">
        <span className="grid size-16 place-items-center rounded-full bg-card text-ink shadow-soft">
          <UserMinus aria-hidden="true" size={32} />
        </span>
        <h1 className="font-heading text-title">{t.removeQuestion(member.name)}</h1>
        <p className="text-body text-muted">{t.removeDetail(member.name)}</p>
      </header>
      <AnswerTileGroup label={t.removeQuestion(member.name)} hideLabel>
        <AnswerTile label={t.keep(member.name)} icon={Check} onClick={() => goBack(back)} />
        <AnswerTile label={t.removeYes(member.name)} icon={UserMinus} onClick={() => void remove()} />
      </AnswerTileGroup>
    </PhoneScreen>
  )
}

function daysFor(key: ConsentKey): number {
  return key === 'shareMood' ? NUDGE_SETTINGS.lowCheckInsBeforeNote : NUDGE_SETTINGS.missedCheckInsBeforeText
}

/** Exactly what this person would see if she says yes. */
function previewFor(key: ConsentKey, mother: Mother, member: CircleMember, nurse?: Nurse): string {
  switch (key) {
    case 'nudgeIfQuiet':
      return nudgeText(mother, member, 'missed-check-ins', NUDGE_SETTINGS.missedCheckInsBeforeText).text
    case 'shareMood':
      return nudgeText(mother, member, 'low-mood-run').text
    case 'seesCheckInStatus':
      return circleStrings.helper.checkedIn(firstName(mother))
    case 'canBeAskedToHelp':
      return CIRCLE_MESSAGE_TEMPLATES['nurse-nudge']({ mother, member, nurse, wording: 'check-in' })
  }
}
