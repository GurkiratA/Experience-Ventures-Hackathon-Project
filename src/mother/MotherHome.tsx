import { Brain, Droplet } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { usePageTitle } from '@/app/usePageTitle'
import {
  DEMO_LEAD_MOTHER_ID,
  checkInOn,
  circleOf,
  dayFor,
  firstName,
  latestNurseActionForMother,
  motherById,
  nurseById,
  useSnapshot,
  useStore,
  useToday,
} from '@/data'
import { CHECK_IN_ANSWERS } from '@/domain'
import type { CareTeamPerson } from '@/ui'
import { AnswerTile, AnswerTileGroup, Button, Card, CareTeamSheet, WeekBar, checkInIcons, strings } from '@/ui'
import { toneForCheckIn } from '@/rules'
import { formatClockTime } from '@/lib/format'
import { motherStrings as t } from './strings'

/**
 * Placeholder for the mother's app (owned by the mother feature area).
 * Shows the shared pieces wired to the store: week bar, one-tap check-in, care-team sheet.
 */
export function MotherHome() {
  usePageTitle(t.pageTitle)
  const [params] = useSearchParams()
  const motherId = params.get('mother') ?? DEMO_LEAD_MOTHER_ID
  const snapshot = useSnapshot()
  const store = useStore()
  const today = useToday()
  const mother = motherById(snapshot, motherId)

  if (!mother) {
    return <p className="p-6 text-body text-ink">{t.notFound}</p>
  }

  const todays = checkInOn(snapshot, mother.id, today)
  const nurse = nurseById(snapshot, mother.nurseId)
  const note = latestNurseActionForMother(snapshot, mother.id)
  const team: CareTeamPerson[] = [
    ...(nurse ? [{ name: t.nurseName(nurse.name), detail: t.readsBy(formatClockTime(nurse.readsBy)), avatarTone: 'apricot' as const }] : []),
    ...circleOf(snapshot, mother.id)
      .filter((m) => m.consent.nudgeIfQuiet || m.consent.canBeAskedToHelp)
      .map((m) => ({ name: m.name, detail: m.consent.nudgeIfQuiet ? t.ifYouGoQuiet : t.canHelp, avatarTone: 'sage' as const })),
  ]

  return (
    <div className="flex min-h-dvh justify-center bg-ground font-body text-ink">
      <div className="relative flex min-h-dvh w-full max-w-[430px] flex-col">
        <main className="flex flex-1 flex-col gap-6 px-4 pb-8 pt-6">
          <header className="flex flex-col gap-4">
            <h1 className="font-heading text-title">{t.greeting(firstName(mother))}</h1>
            <WeekBar day={dayFor(mother, today)} />
          </header>

          <Card title={t.checkInQuestion}>
            <AnswerTileGroup label={t.checkInQuestion} hideLabel>
              {CHECK_IN_ANSWERS.map((answer) => (
                <AnswerTile
                  key={answer}
                  label={strings.checkIn[answer]}
                  icon={checkInIcons[answer]}
                  tone={toneForCheckIn(answer)}
                  selected={todays?.status === answer}
                  onClick={() => void store.submitCheckIn({ motherId: mother.id, answer })}
                />
              ))}
            </AnswerTileGroup>
            {todays && todays.status !== 'missed' && (
              <p className="mt-4 text-body text-muted" role="status">
                {t.checkInSaved}
              </p>
            )}
          </Card>

          <div className="flex flex-col gap-3">
            <Button variant="secondary" icon={Droplet} fullWidth disabled>
              {t.checkBleeding}
            </Button>
            <Button variant="secondary" icon={Brain} fullWidth disabled>
              {t.headache}
            </Button>
          </div>
          <p className="text-body text-muted">{t.comingSoon}</p>

          {note?.noteToMother && (
            <Card title={t.fromYourNurse}>
              <p className="text-body">{note.noteToMother}</p>
            </Card>
          )}
        </main>
        <CareTeamSheet title={t.careTeamTitle} people={team} />
      </div>
    </div>
  )
}
