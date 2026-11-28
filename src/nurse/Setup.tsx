import { Check, UserPlus } from "lucide-react";
import { type FormEvent, type ReactNode, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import type { BirthType, Mother, WatchItem } from "@/domain";
import { WATCH_ITEMS } from "@/domain";
import { useStore, useToday } from "@/data";
import { addDays } from "@/lib/dates";
import { Button, cx } from "@/ui";
import { nurseStrings as t } from "./strings";
import { NURSE_ID } from "./useNurseQueue";

const s = t.setup;
const BIRTH_TYPES: BirthType[] = ["vaginal", "c-section"];

type Errors = Partial<
  Record<"name" | "birthDate" | "birthType" | "contact" | "form", string>
>;

/**
 * `/nurse/add`: set up a mother at discharge, in under a minute. Her name, birth date,
 * birth type as two big choices, anything to watch, and one partner or helper. She is on
 * the list at once; the Ready screen gives her link.
 */
export function Setup() {
  const store = useStore();
  const today = useToday();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState(() => addDays(today, -2));
  const [birthType, setBirthType] = useState<BirthType | null>(null);
  const [watch, setWatch] = useState<WatchItem[] | "none">([]);
  const [note, setNote] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const [created, setCreated] = useState<Mother | null>(null);
  const ids = {
    name: useId(),
    date: useId(),
    type: useId(),
    note: useId(),
    cName: useId(),
    cPhone: useId(),
    err: useId(),
  };

  const toggle = (item: WatchItem) =>
    setWatch((w) => {
      const list = w === "none" ? [] : w;
      return list.includes(item)
        ? list.filter((x) => x !== item)
        : [...list, item];
    });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = s.nameMissing;
    if (!birthDate) next.birthDate = s.birthDateMissing;
    else if (birthDate > today) next.birthDate = s.birthDateFuture;
    if (!birthType) next.birthType = s.birthTypeMissing;
    if (contactName.trim() && !contactPhone.trim())
      next.contact = s.contactPhoneMissing;
    setErrors(next);
    if (Object.keys(next).length > 0) {
      if (next.name) nameRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      let mother = created;
      if (!mother) {
        mother = await store.addMother({
          name,
          birthDate,
          birthType: birthType!,
          nurseId: NURSE_ID,
          watch: watch === "none" ? [] : watch,
          note,
        });
        setCreated(mother);
      }
      if (contactName.trim()) {
        await store.addCircleMember({
          motherId: mother.id,
          name: contactName,
          relationship: "other",
          phone: contactPhone,
          consent: { nudgeIfQuiet: true },
          addedBy: "nurse",
        });
      }
      await navigate(`/nurse/mother/${mother.id}/ready`);
    } catch (err) {
      setErrors({
        form: s.error(err instanceof Error ? err.message : String(err)),
      });
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="nurse-setup-heading"
      className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-6 pt-6 pb-10"
    >
      <h2
        id="nurse-setup-heading"
        className="flex items-center gap-3 font-heading text-title"
      >
        <UserPlus aria-hidden="true" size={28} className="shrink-0" />
        {s.title}
      </h2>

      <form
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-5 rounded-card bg-card p-6 shadow-soft"
      >
        <fieldset disabled={!!created} className="contents">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
            <Field id={ids.name} label={s.name} error={errors.name}>
              <input
                ref={nameRef}
                id={ids.name}
                type="text"
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={s.namePlaceholder}
                aria-invalid={!!errors.name || undefined}
                aria-describedby={errors.name ? `${ids.name}-error` : undefined}
                className={inputClass}
              />
            </Field>
            <Field id={ids.date} label={s.birthDate} error={errors.birthDate}>
              <input
                id={ids.date}
                type="date"
                value={birthDate}
                max={today}
                onChange={(e) => setBirthDate(e.target.value)}
                aria-invalid={!!errors.birthDate || undefined}
                aria-describedby={
                  errors.birthDate ? `${ids.date}-error` : undefined
                }
                className={inputClass}
              />
            </Field>
          </div>

          <fieldset
            className="flex flex-col gap-2"
            aria-describedby={
              errors.birthType ? `${ids.type}-error` : undefined
            }
          >
            <legend className="mb-2 text-body font-semibold">
              {s.birthType}
            </legend>
            <div className="grid grid-cols-2 gap-3">
              {BIRTH_TYPES.map((type) => (
                <label
                  key={type}
                  className={cx(
                    "flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-tile border-2 px-4 font-heading text-heading",
                    "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
                    birthType === type
                      ? "border-plum bg-ground"
                      : "border-line bg-card hover:border-muted",
                  )}
                >
                  <input
                    type="radio"
                    name="birth-type"
                    value={type}
                    checked={birthType === type}
                    onChange={() => setBirthType(type)}
                    className="sr-only"
                  />
                  {birthType === type && (
                    <Check aria-hidden="true" size={22} className="shrink-0" />
                  )}
                  {t.panel.birthType[type]}
                </label>
              ))}
            </div>
            {errors.birthType && (
              <ErrorLine id={`${ids.type}-error`}>{errors.birthType}</ErrorLine>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-body font-semibold">{s.watch}</legend>
            <div className="flex flex-wrap gap-2">
              {WATCH_ITEMS.map((item) => {
                const on = watch !== "none" && watch.includes(item);
                return (
                  <ChipButton
                    key={item}
                    pressed={on}
                    onClick={() => toggle(item)}
                  >
                    {t.panel.watch[item]}
                  </ChipButton>
                );
              })}
              <ChipButton
                pressed={watch === "none"}
                onClick={() => setWatch((w) => (w === "none" ? [] : "none"))}
              >
                {s.none}
              </ChipButton>
            </div>
            <label htmlFor={ids.note} className="sr-only">
              {s.note}
            </label>
            <input
              id={ids.note}
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={`${s.note} ${s.optional}`}
              className={cx(inputClass, "mt-1")}
            />
          </fieldset>
        </fieldset>

        {created && (
          <p role="status" className="text-small font-semibold">
            {s.savedAlready(created.name)}
          </p>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-body font-semibold">
            {s.contact}{" "}
            <span className="font-normal text-muted">{s.optional}</span>
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={ids.cName} className="sr-only">
                {s.contactName}
              </label>
              <input
                id={ids.cName}
                type="text"
                autoComplete="off"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder={s.contactName}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor={ids.cPhone} className="sr-only">
                {s.contactPhone}
              </label>
              <input
                id={ids.cPhone}
                type="tel"
                autoComplete="off"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder={s.contactPhone}
                aria-invalid={!!errors.contact || undefined}
                aria-describedby={
                  errors.contact ? `${ids.cPhone}-error` : `${ids.cPhone}-hint`
                }
                className={inputClass}
              />
            </div>
          </div>
          {errors.contact ? (
            <ErrorLine id={`${ids.cPhone}-error`}>{errors.contact}</ErrorLine>
          ) : (
            <p id={`${ids.cPhone}-hint`} className="text-small text-muted">
              {s.contactHint}
            </p>
          )}
        </fieldset>

        {errors.form && <ErrorLine id={ids.err}>{errors.form}</ErrorLine>}

        <Button type="submit" icon={UserPlus} disabled={busy} fullWidth>
          {s.submit}
        </Button>
      </form>
    </section>
  );
}

const inputClass =
  "min-h-12 w-full rounded-button border border-muted bg-card px-3 text-body text-ink placeholder:text-muted";

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-body font-semibold">
        {label}
      </label>
      {children}
      {error && <ErrorLine id={`${id}-error`}>{error}</ErrorLine>}
    </div>
  );
}

function ErrorLine({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-small font-semibold">
      {children}
    </p>
  );
}

function ChipButton({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-body",
        pressed
          ? "border-plum bg-ground font-semibold shadow-[inset_0_0_0_1px_var(--plum)]"
          : "border-line bg-card hover:border-muted",
      )}
    >
      {pressed && <Check aria-hidden="true" size={16} className="shrink-0" />}
      {children}
    </button>
  );
}
