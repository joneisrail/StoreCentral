"use client"

import type { ReactNode } from "react"

import { FRAGRANCE_FAMILIES } from "@lib/fragrance-families"
import { Button } from "@modules/common/components/ui"
import {
  FINDER_GENDERS,
  type FinderMatch,
  type FinderState,
} from "@lib/util/finder-state"

const FOCUS =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"

export const chipClass = (pressed: boolean) =>
  `inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-soft border px-4 text-sm font-medium ${FOCUS} ${
    pressed
      ? "border-charcoal bg-charcoal text-paper"
      : "border-line-strong bg-paper text-charcoal hover:bg-ivory"
  }`

const toggle = <T,>(list: T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

type FinderFormProps = {
  state: FinderState
  onChange: (next: FinderState) => void
  /** Extra preference groups that need search results, such as notes. */
  children?: ReactNode
}

const MATCH_OPTIONS: Array<{ value: FinderMatch; label: string }> = [
  { value: "any", label: "Match any" },
  { value: "all", label: "Match all" },
]

const FinderForm = ({ state, onChange, children }: FinderFormProps) => (
  <form
    onSubmit={(event) => event.preventDefault()}
    className="flex flex-col gap-y-8"
    aria-label="Fragrance preferences"
    data-testid="finder-form"
  >
    <fieldset>
      <legend className="mb-3 font-serif text-xl font-light text-charcoal">
        Fragrance family
      </legend>
      <div className="flex flex-wrap gap-2" data-testid="finder-families">
        {FRAGRANCE_FAMILIES.map((family) => {
          const pressed = state.families.includes(family.label)

          return (
            <button
              key={family.slug}
              type="button"
              aria-pressed={pressed}
              data-testid={`finder-family-${family.slug}`}
              className={chipClass(pressed)}
              onClick={() =>
                onChange({
                  ...state,
                  families: toggle(state.families, family.label),
                })
              }
            >
              {family.label}
            </button>
          )
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-2" data-testid="finder-match">
        {MATCH_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={state.match === option.value}
            className={chipClass(state.match === option.value)}
            onClick={() => onChange({ ...state, match: option.value })}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>

    <fieldset>
      <legend className="mb-3 font-serif text-xl font-light text-charcoal">Gender</legend>
      <div className="flex flex-wrap gap-2" data-testid="finder-genders">
        {FINDER_GENDERS.map((gender) => {
          const pressed = state.genders.includes(gender)

          return (
            <button
              key={gender}
              type="button"
              aria-pressed={pressed}
              className={chipClass(pressed)}
              onClick={() =>
                onChange({ ...state, genders: toggle(state.genders, gender) })
              }
            >
              {gender}
            </button>
          )
        })}
      </div>
    </fieldset>

    <label className="flex min-h-[44px] cursor-pointer items-center gap-x-2 rounded-soft border border-line bg-paper px-4">
      <input
        type="checkbox"
        checked={state.inStock}
        onChange={() => onChange({ ...state, inStock: !state.inStock })}
        className={`h-5 w-5 shrink-0 accent-gold-deep ${FOCUS}`}
        data-testid="finder-in-stock"
      />
      <span className="text-charcoal">In stock only</span>
    </label>

    {children}

    <Button type="submit" className="w-full">
      Show results
    </Button>
  </form>
)

export default FinderForm
