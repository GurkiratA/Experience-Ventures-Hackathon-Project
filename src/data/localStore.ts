import type {
  BleedingReport,
  CheckIn,
  CircleMember,
  CircleMessage,
  HeadacheReport,
  IncisionReport,
  Mother,
  NurseAction,
  NurseMessage,
  Report,
} from '@/domain'
import { addDays } from '@/lib/dates'
import { checkInStatusFor, circleNudges, evaluateBleeding, evaluateDailyCheckIn, evaluateHeadache, evaluateIncision } from '@/rules'
import { now as clockNow, today as clockToday } from './clock'
import { CIRCLE_MESSAGE_TEMPLATES } from './messageTemplates'
import { SCENE_CONTINUES, type SceneId, carriedInto, playScene } from './scenes'
import { DEMO_LEAD_MOTHER_ID, STORE_VERSION, createSeed, steadyAnswerFor } from './seed'
import type { DemoStore, StoreSnapshot } from './store'

export const STORAGE_KEY = 'pcm.store.v1'
export const CHANNEL_NAME = 'pcm.store'

export interface LocalStoreOptions {
  /** Defaults to window.localStorage. Pass null to keep state in memory only. */
  storage?: Storage | null
  /** Defaults to a BroadcastChannel named CHANNEL_NAME when available. */
  channel?: BroadcastChannel | null
  /** Real wall-clock time; the demo clock is added on top. */
  realNow?: () => Date
  newId?: () => string
  /**
   * Write circle texts (nudges, the nurse's nudges, welcome texts) inside the store. Default true.
   * The app passes false and wraps the store with the circle area's sender
   * (src/circle/withCircleTexts.ts), so every text goes through one sending interface.
   */
  writesCircleTexts?: boolean
  /**
   * A private, in-memory store built the same way as this one, on a fresh seed. `loadScene`
   * replays a scene on it, so the scene gets the same rules and texts as live use. Defaults to
   * an in-memory local store with these options; the app passes its full store (with the
   * circle area's sender), see src/app/appStore.ts.
   */
  freshStore?: () => DemoStore
}

type Mutator = (draft: Draft) => void
type Draft = { -readonly [K in keyof StoreSnapshot]: StoreSnapshot[K] extends readonly (infer T)[] ? T[] : StoreSnapshot[K] }

/**
 * On-device store: localStorage holds the data, BroadcastChannel tells other tabs
 * on the same device to re-read it, so two tabs (mother and nurse) stay in step live.
 * Every write re-reads storage first, applies the change and saves the whole snapshot.
 */
export function createLocalStore(options: LocalStoreOptions = {}): DemoStore {
  const storage = options.storage === undefined ? safeLocalStorage() : options.storage
  const realNow = options.realNow ?? (() => new Date())
  const newId = options.newId ?? randomUuid
  const writesCircleTexts = options.writesCircleTexts ?? true
  const channel =
    options.channel === undefined
      ? typeof BroadcastChannel === 'undefined'
        ? null
        : new BroadcastChannel(CHANNEL_NAME)
      : options.channel
  const listeners = new Set<() => void>()

  let snapshot: StoreSnapshot = load() ?? save(createSeed(realNow()))

  function load(): StoreSnapshot | null {
    if (!storage) return null
    try {
      const raw = storage.getItem(STORAGE_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw) as StoreSnapshot
      return parsed.version === STORE_VERSION ? parsed : null
    } catch (error) {
      console.warn(`localStore: could not read "${STORAGE_KEY}", starting from the seed`, error)
      return null
    }
  }

  function save(next: StoreSnapshot): StoreSnapshot {
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch (error) {
        console.warn(`localStore: could not save "${STORAGE_KEY}"; changes will not reach other tabs`, error)
      }
    }
    return next
  }

  function emit() {
    for (const listener of listeners) listener()
  }

  /** Another tab changed the data: re-read it. */
  function refresh() {
    const latest = load()
    if (latest && JSON.stringify(latest) !== JSON.stringify(snapshot)) {
      snapshot = latest
      emit()
    }
  }

  channel?.addEventListener('message', refresh)
  // An in-memory store (no storage) has nothing another tab could change.
  if (storage && typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY) refresh()
    })
  }

  function commit(mutate: Mutator): StoreSnapshot {
    const base = load() ?? snapshot
    const draft = structuredClone(base) as Draft
    mutate(draft)
    snapshot = save(Object.freeze(draft) as StoreSnapshot)
    emit()
    channel?.postMessage({ type: 'changed', at: realNow().toISOString() })
    return snapshot
  }

  const nowIso = (d: Pick<StoreSnapshot, 'clock'>) => clockNow(d, realNow()).toISOString()

  /** A short id, so her link stays short (/m/<code>). Never reuses an id on the list. */
  function newMotherId(draft: Draft): string {
    const taken = (id: string) => draft.mothers.some((m) => m.id === id)
    for (let attempt = 0; attempt < 20; attempt++) {
      const code = newId().replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase()
      if (code && !taken(`mother-${code}`)) return `mother-${code}`
    }
    const fallback = `mother-${newId().replace(/[^a-z0-9]/gi, '').toLowerCase()}`
    if (taken(fallback)) throw new Error(`localStore: could not make a new id for a mother ("${fallback}" is taken)`)
    return fallback
  }

  function requireMother(draft: Draft, motherId: string) {
    const mother = draft.mothers.find((m) => m.id === motherId)
    if (!mother) throw new Error(`localStore: mother "${motherId}" not found`)
    return mother
  }

  function requireMember(draft: Draft, memberId: string): CircleMember {
    const member = draft.circle.find((c) => c.id === memberId)
    if (!member) throw new Error(`localStore: circle member "${memberId}" not found`)
    return member
  }

  function putCheckIn(draft: Draft, checkIn: CheckIn) {
    draft.checkIns = draft.checkIns.filter((c) => !(c.motherId === checkIn.motherId && c.date === checkIn.date))
    draft.checkIns.push(checkIn)
  }

  /** Send the circle nudges her consent allows for her current check-in pattern. */
  function sendNudges(draft: Draft, motherId: string, at: string) {
    if (!writesCircleTexts) return
    const mother = requireMother(draft, motherId)
    const history = draft.checkIns.filter((c) => c.motherId === motherId)
    const members = draft.circle.filter((c) => c.motherId === motherId)
    const sent = draft.messages.filter((m) => m.motherId === motherId)
    for (const nudge of circleNudges(history, members, sent)) {
      const member = requireMember(draft, nudge.memberId)
      draft.messages.push({
        id: newId(),
        motherId,
        memberId: member.id,
        at,
        reason: nudge.reason,
        text: CIRCLE_MESSAGE_TEMPLATES[nudge.reason]({ mother, member }),
      })
    }
  }

  /** Background mothers give their steady seed answer so the nurse list stays steady while the demo follows the lead. */
  function backgroundCheckIn(draft: Draft, motherId: string, date: string, at: string) {
    if (draft.checkIns.some((c) => c.motherId === motherId && c.date === date)) return
    putCheckIn(draft, { id: newId(), motherId, date, status: steadyAnswerFor(motherId), answeredAt: at })
  }

  const store: DemoStore = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    now: () => clockNow(snapshot, realNow()),

    async submitCheckIn(input) {
      const { motherId, date } = input
      let saved: CheckIn | undefined
      commit((d) => {
        requireMother(d, motherId)
        const at = nowIso(d)
        const base = { id: newId(), motherId, date: date ?? clockToday(d, realNow()), answeredAt: at }
        if ('answers' in input) {
          const reportIds = input.reportIds ?? []
          const checks = reportIds.map((id) => {
            const report = d.reports.find((r) => r.id === id && r.motherId === motherId)
            if (!report) throw new Error(`localStore: report "${id}" not found for ${motherId}'s check-in`)
            return report
          })
          const result = evaluateDailyCheckIn(input.answers, checks)
          saved = { ...base, status: checkInStatusFor(result), answers: input.answers, result, reportIds }
        } else {
          saved = { ...base, status: input.answer }
        }
        putCheckIn(d, saved)
        sendNudges(d, motherId, at)
      })
      return saved!
    },

    async recordMissedCheckIn({ motherId, date }) {
      let saved: CheckIn | undefined
      commit((d) => {
        requireMother(d, motherId)
        const existing = d.checkIns.find((c) => c.motherId === motherId && c.date === date)
        if (existing) {
          saved = existing
          return
        }
        saved = { id: newId(), motherId, date, status: 'missed' }
        putCheckIn(d, saved)
        sendNudges(d, motherId, nowIso(d))
      })
      return saved!
    },

    async submitBleedingReport({ motherId, answers, measurement }) {
      let saved: BleedingReport | undefined
      commit((d) => {
        requireMother(d, motherId)
        saved = { id: newId(), motherId, kind: 'bleeding', submittedAt: nowIso(d), answers, result: evaluateBleeding(answers) }
        if (measurement) saved.measurement = measurement
        d.reports.push(saved)
        dropOldPhotos(d.reports)
      })
      return saved!
    },

    async submitHeadacheReport({ motherId, answers }) {
      let saved: HeadacheReport | undefined
      commit((d) => {
        requireMother(d, motherId)
        saved = { id: newId(), motherId, kind: 'headache', submittedAt: nowIso(d), answers, result: evaluateHeadache(answers) }
        d.reports.push(saved)
      })
      return saved!
    },

    async submitIncisionReport({ motherId, answers }) {
      let saved: IncisionReport | undefined
      commit((d) => {
        requireMother(d, motherId)
        saved = { id: newId(), motherId, kind: 'incision', submittedAt: nowIso(d), answers, result: evaluateIncision(answers) }
        d.reports.push(saved)
      })
      return saved!
    },

    async recordCheckInCallTapped({ checkInId }) {
      let saved: CheckIn | undefined
      commit((d) => {
        const checkIn = d.checkIns.find((c) => c.id === checkInId)
        if (!checkIn) throw new Error(`localStore: check-in "${checkInId}" not found for call tap`)
        checkIn.callTappedAt ??= nowIso(d)
        saved = { ...checkIn }
      })
      return saved!
    },

    async recordCallTapped({ reportId }) {
      let saved: Report | undefined
      commit((d) => {
        const report = d.reports.find((r) => r.id === reportId)
        if (!report) throw new Error(`localStore: report "${reportId}" not found for call tap`)
        report.callTappedAt ??= nowIso(d)
        saved = { ...report }
      })
      return saved!
    },

    async addNurseAction(input) {
      let saved: NurseAction | undefined
      commit((d) => {
        requireMother(d, input.motherId)
        if (input.reportId && !d.reports.some((r) => r.id === input.reportId)) {
          throw new Error(`localStore: report "${input.reportId}" not found for nurse action`)
        }
        saved = { id: newId(), at: nowIso(d), ...input }
        d.nurseActions.push(saved)
      })
      return saved!
    },

    async addMother(input) {
      let saved: Mother | undefined
      commit((d) => {
        const name = input.name.trim()
        if (!name) throw new Error('localStore: a new mother needs a name')
        if (!d.nurses.some((n) => n.id === input.nurseId)) throw new Error(`localStore: nurse "${input.nurseId}" not found for new mother`)
        const at = nowIso(d)
        const note = input.note?.trim()
        saved = {
          id: newMotherId(d),
          name,
          birthDate: input.birthDate,
          birthType: input.birthType,
          // Set up at discharge: today is her first day home.
          dischargeDate: clockToday(d, realNow()),
          nurseId: input.nurseId,
          watch: [...new Set(input.watch ?? [])],
          ...(note ? { note } : {}),
          setUpAt: at,
        }
        d.mothers.push(saved)
      })
      return saved!
    },

    async setCardHandedOver({ motherId, handedOver }) {
      let saved: Mother | undefined
      commit((d) => {
        const mother = requireMother(d, motherId)
        mother.cardHandedOver = handedOver
        saved = { ...mother }
      })
      return saved!
    },

    async sendNurseMessage(input) {
      let saved: NurseMessage | undefined
      commit((d) => {
        requireMother(d, input.motherId)
        const text = input.text.trim()
        if (!text) throw new Error(`localStore: an empty message for ${input.motherId} was not sent`)
        if (input.from === 'nurse' && !d.nurses.some((n) => n.id === input.nurseId)) {
          throw new Error(`localStore: nurse "${input.nurseId ?? ''}" not found for a message to ${input.motherId}`)
        }
        saved = {
          id: newId(),
          motherId: input.motherId,
          from: input.from,
          ...(input.from === 'nurse' ? { nurseId: input.nurseId } : {}),
          text,
          at: nowIso(d),
        }
        d.nurseMessages.push(saved)
      })
      return saved!
    },

    async markNurseMessagesRead({ motherId }) {
      const unread = (m: NurseMessage) => m.motherId === motherId && m.from === 'nurse' && !m.readAt
      if (!(load() ?? snapshot).nurseMessages.some(unread)) return
      commit((d) => {
        const at = nowIso(d)
        for (const m of d.nurseMessages) if (unread(m)) m.readAt = at
      })
    },

    async nudgeCircle({ motherId, nurseId, wording, noteToMother }) {
      let action: NurseAction | undefined
      let recipients: CircleMember[] = []
      commit((d) => {
        const mother = requireMother(d, motherId)
        recipients = d.circle.filter((c) => c.motherId === motherId && c.consent.canBeAskedToHelp).map((c) => ({ ...c }))
        if (recipients.length === 0) {
          throw new Error(`localStore: ${mother.id} has not allowed her nurse to text anyone in her circle`)
        }
        const at = nowIso(d)
        action = {
          id: newId(),
          motherId,
          nurseId,
          kind: 'nudged-circle',
          at,
          note: recipients.map((r) => r.name).join(', '),
          ...(noteToMother ? { noteToMother } : {}),
        }
        d.nurseActions.push(action)
        if (!writesCircleTexts) return
        const nurse = d.nurses.find((n) => n.id === nurseId)
        for (const member of recipients) {
          d.messages.push({
            id: newId(),
            motherId,
            memberId: member.id,
            at,
            reason: 'nurse-nudge',
            text: CIRCLE_MESSAGE_TEMPLATES['nurse-nudge']({ mother, member, nurse, wording }),
          })
        }
      })
      return { action: action!, recipients }
    },

    async sendCircleMessage(input) {
      let saved: CircleMessage | undefined
      commit((d) => {
        requireMother(d, input.motherId)
        requireMember(d, input.memberId)
        saved = { id: newId(), at: nowIso(d), ...input }
        d.messages.push(saved)
      })
      return saved!
    },

    async acknowledgeCircleMessage({ messageId }) {
      let saved: CircleMessage | undefined
      commit((d) => {
        const message = d.messages.find((m) => m.id === messageId)
        if (!message) throw new Error(`localStore: circle text "${messageId}" not found to acknowledge`)
        message.acknowledgedAt ??= nowIso(d)
        saved = { ...message }
      })
      return saved!
    },

    async updateCircleConsent({ memberId, consent }) {
      let saved: CircleMember | undefined
      commit((d) => {
        const member = requireMember(d, memberId)
        member.consent = { ...member.consent, ...consent }
        saved = { ...member }
      })
      return saved!
    },

    async addCircleMember({ motherId, name, relationship, phone, consent, addedBy }) {
      let saved: CircleMember | undefined
      commit((d) => {
        const mother = requireMother(d, motherId)
        const trimmed = name.trim()
        if (!trimmed) throw new Error(`localStore: a new circle member for ${mother.id} needs a name`)
        saved = { id: newId(), motherId, name: trimmed, relationship, phone: phone.trim(), consent: { ...MOST_PRIVATE, ...consent } }
        d.circle.push(saved)
        if (!writesCircleTexts) return
        d.messages.push({
          id: newId(),
          motherId,
          memberId: saved.id,
          at: nowIso(d),
          reason: 'welcome',
          text: CIRCLE_MESSAGE_TEMPLATES.welcome({ mother, member: saved, addedBy }),
        })
      })
      return saved!
    },

    async removeCircleMember({ memberId }) {
      let removed: CircleMember | undefined
      commit((d) => {
        removed = { ...requireMember(d, memberId) }
        d.circle = d.circle.filter((c) => c.id !== memberId)
      })
      return removed!
    },

    async reset() {
      commit((d) => {
        Object.assign(d, structuredClone(createSeed(realNow())))
        delete d.scene
        delete d.carried
      })
    },

    async loadScene(id) {
      const loadedAt = realNow().toISOString()
      const live = load() ?? snapshot
      const reached = (data: StoreSnapshot, after: SceneId) =>
        data.scene?.id === after && !!SCENE_CONTINUES[id]?.reached(data, clockToday(data, realNow()))

      // Moving on from the beat this one continues: keep what she did live.
      const continues = SCENE_CONTINUES[id]
      if (continues && reached(live, continues.after)) {
        commit((d) => {
          d.scene = { id, loadedAt }
          delete d.carried
        })
        return
      }
      // Back from the beats in between: bring back what she did live before them.
      if (continues && live.carried && reached(live.carried, continues.after)) {
        const kept = structuredClone(live.carried)
        commit((d) => {
          Object.assign(d, kept, { scene: { id, loadedAt } })
          delete d.carried
        })
        return
      }

      const fresh =
        options.freshStore?.() ?? createLocalStore({ storage: null, channel: null, realNow, newId, writesCircleTexts })
      const played = await playScene(id, fresh)
      const carried = carriedInto(id, live, (data) => clockToday(data, realNow()))
      commit((d) => {
        Object.assign(d, structuredClone(played), { scene: { id, loadedAt } })
        if (carried) d.carried = carried
        else delete d.carried
      })
    },

    async advanceDay() {
      commit((d) => {
        const closing = clockToday(d, realNow())
        const next = addDays(closing, 1)
        const closingAt = clockNow(d, realNow()).toISOString()
        for (const mother of d.mothers) {
          if (mother.id === DEMO_LEAD_MOTHER_ID) {
            if (!d.checkIns.some((c) => c.motherId === mother.id && c.date === closing)) {
              putCheckIn(d, { id: newId(), motherId: mother.id, date: closing, status: 'missed' })
            }
          } else {
            backgroundCheckIn(d, mother.id, closing, closingAt)
          }
        }
        d.clock = { dayOffset: d.clock.dayOffset + 1 }
        const openingAt = clockNow(d, realNow()).toISOString()
        for (const mother of d.mothers) {
          if (mother.id === DEMO_LEAD_MOTHER_ID) sendNudges(d, mother.id, openingAt)
          else backgroundCheckIn(d, mother.id, next, openingAt)
        }
      })
    },
  }

  return store
}

/** A new person in her circle starts with nothing shared, nobody nudged, and the nurse texting nobody. */
const MOST_PRIVATE: CircleMember['consent'] = {
  nudgeIfQuiet: false,
  seesCheckInStatus: false,
  shareMood: false,
  canBeAskedToHelp: false,
}

/** Photos kept on this device: each is about 100 KB, and localStorage holds about 5 MB in all. */
export const MAX_KEPT_PHOTOS = 12

/** Keeps the photos of the latest reports only; older reports keep their measurements. */
function dropOldPhotos(reports: Report[]): void {
  let kept = 0
  for (let i = reports.length - 1; i >= 0; i--) {
    const r = reports[i]!
    if (r.kind !== 'bleeding' || !r.measurement?.photo) continue
    if (++kept > MAX_KEPT_PHOTOS) {
      const { photo: _dropped, ...rest } = r.measurement
      reports[i] = { ...r, measurement: rest }
    }
  }
}

/**
 * A random v4 UUID. crypto.randomUUID exists only in secure contexts, so a phone opening the
 * dev server on a plain-http local address (`npm run phone`) builds one from getRandomValues.
 */
export function randomUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6]! & 0x0f) | 0x40
  b[8] = (b[8]! & 0x3f) | 0x80
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}
