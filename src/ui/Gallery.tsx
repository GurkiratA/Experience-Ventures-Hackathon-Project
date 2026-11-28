import { Phone, Stethoscope } from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'
import type { CheckInAnswer } from '@/domain'
import { CHECK_IN_ANSWERS, CLOT_SIZES, PAD_FILLS, RIGHT_NOW, STATUS_TONES, TIMES_ON_PAD } from '@/domain'
import { AnswerTile, AnswerTileGroup } from './AnswerTile'
import { Button } from './Button'
import { Card } from './Card'
import { Avatar, CareTeamSheet, type CareTeamPerson } from './CareTeamSheet'
import { ClotSizeGlyph } from './ClotSizeGlyph'
import { checkInIcons, padFillIcons, rightNowIcons, timeOnPadIcons } from './icons'
import { StatusChip, StatusDot } from './StatusDot'
import { strings } from './strings'
import { ThemeToggle } from './ThemeProvider'
import { UrgentTakeover } from './UrgentTakeover'
import { WeekBar } from './WeekBar'

const answerTone = { fine: 'okay', 'not-sure': 'not-sure', 'not-fine': 'not-okay' } as const

const demoTeam: CareTeamPerson[] = [
  { name: 'Nurse Priya', detail: 'Reads by 9 a.m.', avatarTone: 'apricot' },
  { name: 'Sam', detail: 'If you go quiet', avatarTone: 'sage' },
]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-heading text-heading text-ink">{title}</h2>
      {children}
    </section>
  )
}

/** Every shared component in every state, for visual checks. Mount it at any route. Needs <ThemeProvider> for the toggle. */
export function Gallery() {
  const [answer, setAnswer] = useState<CheckInAnswer | null>('not-sure')
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-12 bg-ground px-4 py-8 font-body text-ink sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-title">Component gallery</h1>
        <ThemeToggle />
      </header>

      <Section title="Status dots">
        <Card>
          <div className="flex flex-col gap-4">
            {(['sm', 'md', 'lg'] as const).map((size) => (
              <div key={size} className="flex flex-wrap items-center gap-6">
                <span className="w-8 text-small text-muted">{size}</span>
                {STATUS_TONES.map((tone) => (
                  <StatusDot key={tone} tone={tone} size={size} />
                ))}
              </div>
            ))}
            <div className="flex flex-wrap gap-6 border-t border-line pt-4">
              {STATUS_TONES.map((tone) => (
                <StatusChip key={tone} tone={tone} />
              ))}
            </div>
          </div>
        </Card>
        <div className="flex flex-wrap gap-6 rounded-card bg-ground p-4">
          {STATUS_TONES.map((tone) => (
            <StatusChip key={tone} tone={tone} size="lg" />
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <Card>
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button>Check bleeding</Button>
              <Button variant="secondary" icon={Stethoscope}>
                Headache
              </Button>
              <Button variant="quiet">Not now</Button>
              <Button disabled>Disabled</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="compact" icon={Phone}>
                Call
              </Button>
              <Button size="compact" variant="secondary">
                Book a visit
              </Button>
              <Button size="compact" variant="quiet">
                History
              </Button>
              <Button size="compact" variant="secondary" href="#gallery-link">
                Link as button
              </Button>
            </div>
            <Button fullWidth>Full width</Button>
          </div>
        </Card>
      </Section>

      <Section title="Answer tiles">
        <div className="grid gap-6 md:grid-cols-2">
          <Card title="How are you today?">
            <AnswerTileGroup label="How are you today?" hideLabel>
              {CHECK_IN_ANSWERS.map((a) => (
                <AnswerTile
                  key={a}
                  label={strings.checkIn[a]}
                  icon={checkInIcons[a]}
                  tone={answerTone[a]}
                  selected={answer === a}
                  onClick={() => setAnswer(answer === a ? null : a)}
                />
              ))}
            </AnswerTileGroup>
          </Card>
          <Card title="Other states">
            <div className="flex flex-col gap-3">
              <AnswerTile label="With a second line" icon={padFillIcons.medium} description="Like the middle picture on the card" />
              <AnswerTile label="Selected, no tone" icon={timeOnPadIcons.longer} selected />
              <AnswerTile label="Disabled" icon={rightNowIcons.neither} disabled />
            </div>
          </Card>
        </div>
        <Card title="Clot sizes">
          <AnswerTileGroup label="Largest clot, matched to the card" layout="grid">
            {CLOT_SIZES.map((s) => (
              <AnswerTile key={s} label={strings.clotSize[s]} glyph={<ClotSizeGlyph size={s} />} selected={s === 'grape'} />
            ))}
          </AnswerTileGroup>
        </Card>
        <div className="grid gap-6 md:grid-cols-3">
          <Card title="Pad">
            <AnswerTileGroup label="How full is the pad?" hideLabel>
              {PAD_FILLS.map((p) => (
                <AnswerTile key={p} label={strings.padFill[p]} icon={padFillIcons[p]} />
              ))}
            </AnswerTileGroup>
          </Card>
          <Card title="Time on pad">
            <AnswerTileGroup label="When did you put it on?" hideLabel>
              {TIMES_ON_PAD.map((t) => (
                <AnswerTile key={t} label={strings.timeOnPad[t]} icon={timeOnPadIcons[t]} />
              ))}
            </AnswerTileGroup>
          </Card>
          <Card title="Right now">
            <AnswerTileGroup label="Any of these right now?" hideLabel>
              {RIGHT_NOW.map((r) => (
                <AnswerTile key={r} label={strings.rightNow[r]} icon={rightNowIcons[r]} />
              ))}
            </AnswerTileGroup>
          </Card>
        </div>
      </Section>

      <Section title="Week bar">
        <Card>
          <div className="flex flex-col gap-6">
            {[1, 9, 30, 42].map((day) => (
              <WeekBar key={day} day={day} />
            ))}
          </div>
        </Card>
      </Section>

      <Section title="Care team sheet">
        <div className="flex items-center gap-3">
          <Avatar name="Nurse Priya" tone="apricot" />
          <Avatar name="Sam" tone="sage" />
        </div>
        <div className="relative h-80 w-full max-w-[390px] overflow-y-auto rounded-card bg-ground outline outline-line">
          <div className="flex flex-col gap-4 p-4">
            <WeekBar day={9} />
            <Card title="Scroll me">
              <p className="text-body">The sheet stays pinned to the bottom of this frame.</p>
            </Card>
            <Card>
              <p className="text-body">More content.</p>
            </Card>
          </div>
          <CareTeamSheet people={demoTeam} />
        </div>
      </Section>

      <Section title="Urgent takeover">
        <div className="flex flex-wrap gap-6">
          <div className="relative h-[760px] w-[390px] max-w-full overflow-hidden rounded-card">
            <UrgentTakeover
              outcome="contact-care-team"
              heading="Contact your care team now"
              ruleText="Soaking a maxi pad within an hour or passing blood clots larger than an egg."
              sourceLabel="Ontario PCMCH warning signs, March 2026"
              actionLabel="Call your care team"
              actionHref="tel:+15555550100"
              onBack={() => undefined}
              autoFocus={false}
            />
          </div>
          <div className="relative h-[760px] w-[390px] max-w-full overflow-hidden rounded-card">
            <UrgentTakeover
              outcome="call-911"
              heading="Call 911 now"
              ruleText="Fainted, nearly fainted or heart racing, with heavy bleeding: call 911."
              sourceLabel="Team rule built on the Ontario PCMCH warning signs, March 2026"
              actionLabel="Call 911"
              actionHref="tel:911"
              autoFocus={false}
            />
          </div>
        </div>
      </Section>
    </main>
  )
}
