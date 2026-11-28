import { ArrowLeft, ChevronRight, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Route, Routes, useSearchParams } from 'react-router'
import type { To } from 'react-router'
import { usePageTitle } from '@/app/usePageTitle'
import type { CircleMember, Mother } from '@/domain'
import { DEMO_LEAD_MOTHER_ID, circleOf, motherById, nurseById, useSnapshot } from '@/data'
import { formatClockTime } from '@/lib/format'
import type { CareTeamPerson } from '@/ui'
import { Avatar, CareTeamSheet } from '@/ui'
import { AddPerson } from './AddPerson'
import { CONSENT_CHOICES } from './consent'
import { ChoicePage, PersonPage, RemovePage } from './MyCirclePerson'
import { useKeepSearch } from './navigation'
import { Flash, LinkButton, PhoneScreen, type FlashNote } from './parts'
import { PresenterPanel } from './PresenterPanel'
import { circleStrings } from './strings'

const t = circleStrings.mine

/** Shared by the "My circle" screens: whose circle, and a one-line status carried across screens. */
export interface CircleScreenProps {
  mother: Mother
  flash: FlashNote | null
  setFlash: (note: FlashNote | null) => void
}

/**
 * `/mother/circle`: her circle and her choices for each person. One decision per
 * screen, big tiles, an icon with every word. `?mother=` for another mother.
 */
export function MyCircle() {
  usePageTitle(t.pageTitle)
  const [params] = useSearchParams()
  const snapshot = useSnapshot()
  const mother = motherById(snapshot, params.get('mother') ?? DEMO_LEAD_MOTHER_ID)
  const [flash, setFlash] = useState<FlashNote | null>(null)

  useEffect(() => {
    if (!flash) return
    const timer = window.setTimeout(() => setFlash(null), 5000)
    return () => window.clearTimeout(timer)
  }, [flash])

  if (!mother) {
    return (
      <PhoneScreen>
        <p className="py-6 text-body">{t.motherNotFound}</p>
      </PhoneScreen>
    )
  }

  const props: CircleScreenProps = { mother, flash, setFlash }
  return (
    <Routes>
      <Route index element={<CircleList {...props} />} />
      <Route path="add" element={<AddPerson {...props} />} />
      <Route path=":memberId" element={<PersonPage {...props} />} />
      <Route path=":memberId/remove" element={<RemovePage {...props} />} />
      <Route path=":memberId/:choice" element={<ChoicePage {...props} />} />
    </Routes>
  )
}

function CircleList({ mother, flash }: CircleScreenProps) {
  const snapshot = useSnapshot()
  const keep = useKeepSearch()
  const members = circleOf(snapshot, mother.id)
  const nurse = nurseById(snapshot, mother.nurseId)
  const team: CareTeamPerson[] = [
    ...(nurse ? [{ name: t.nurseName(nurse.name), detail: t.readsBy(formatClockTime(nurse.readsBy)), avatarTone: 'apricot' as const }] : []),
    ...members
      .filter((m) => m.consent.nudgeIfQuiet || m.consent.canBeAskedToHelp)
      .map((m) => ({ name: m.name, detail: m.consent.nudgeIfQuiet ? t.ifYouGoQuiet : t.canHelp, avatarTone: 'sage' as const })),
  ]

  return (
    <PhoneScreen footer={<CareTeamSheet title={t.careTeamTitle} people={team} />}>
      <Link
        to={keep('/mother')}
        className="-ml-2 inline-flex min-h-tap items-center gap-2 self-start rounded-button px-2 pr-4 text-lead font-semibold text-ink"
      >
        <ArrowLeft aria-hidden="true" size={24} className="shrink-0" />
        {t.home}
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-title">{t.heading}</h1>
        <p className="text-body text-muted">{t.intro}</p>
      </header>
      <Flash note={flash} />
      {members.length === 0 ? (
        <p className="text-lead">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {members.map((m) => (
            <li key={m.id}>
              <PersonTile member={m} to={keep(`/mother/circle/${m.id}`)} />
            </li>
          ))}
        </ul>
      )}
      <LinkButton to={keep('/mother/circle/add')} icon={UserPlus}>
        {t.add}
      </LinkButton>
      <PresenterPanel />
    </PhoneScreen>
  )
}

function PersonTile({ member, to }: { member: CircleMember; to: To }) {
  const on = CONSENT_CHOICES.filter((c) => member.consent[c.key])
  return (
    <Link
      to={to}
      className="flex min-h-tile items-center gap-4 rounded-tile border-2 border-line bg-card px-5 py-4 text-ink shadow-soft hover:border-muted"
    >
      <Avatar name={member.name} tone="sage" className="size-12" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-lead font-semibold">{member.name}</span>
        <span className="text-body text-muted">{t.relationship[member.relationship]}</span>
        {on.length === 0 ? (
          <span className="text-body text-muted">{t.nothingShared}</span>
        ) : (
          <span className="flex flex-wrap gap-x-3 gap-y-1 text-body">
            {on.map(({ key, icon: Icon }) => (
              <span key={key} className="inline-flex items-center gap-1">
                <Icon aria-hidden="true" size={18} className="shrink-0" />
                {t.choices[key].short}
              </span>
            ))}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden="true" size={24} className="shrink-0 text-muted" />
    </Link>
  )
}
