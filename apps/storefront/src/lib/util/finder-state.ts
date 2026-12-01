import { FRAGRANCE_FAMILIES, familyFromSlug } from "@lib/fragrance-families"

export const FINDER_GENDERS = ["Men", "Women", "Unisex"] as const
export type FinderGender = (typeof FINDER_GENDERS)[number]
export type FinderMatch = "any" | "all"

export type FinderState = {
  /** Canonical labels from the fixed vocabulary only. */
  families: string[]
  match: FinderMatch
  genders: FinderGender[]
  inStock: boolean
  notes: string[]
}

export const EMPTY_FINDER_STATE: FinderState = {
  families: [],
  match: "any",
  genders: [],
  inStock: false,
  notes: [],
}

export const FINDER_FAMILY_ATTRIBUTE = "fragrance_family"
export const FINDER_GENDER_ATTRIBUTE = "gender"
export const FINDER_NOTES_ATTRIBUTE = "notes"
export const FINDER_STOCK_ATTRIBUTE = "in_stock"

export const MAX_NOTE_LENGTH = 60
export const MAX_NOTES = 10

type Params = Record<string, string | string[] | undefined>

/** Only the first value of a repeated key counts; anything but a string is ignored. */
const single = (value: unknown): string => {
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === "string" ? first : ""
}

const list = (value: unknown): string[] => single(value).split(",")

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/g

const unique = <T>(items: T[]): T[] => Array.from(new Set(items))

/**
 * Whether a note can be filtered on and survive the URL round trip. A leading
 * minus would read as an exclusion in the adapter's filter syntax, `:` `<` `>`
 * are filter and markup characters, and a comma is the list separator: it is
 * percent-encoded on write but the decoded value is split again on read.
 */
export const isFinderNote = (note: string): boolean =>
  Boolean(note) &&
  note.length <= MAX_NOTE_LENGTH &&
  !/[<>:,]/.test(note) &&
  !note.startsWith("-")

const parseNotes = (value: unknown): string[] => {
  const seen = new Set<string>()
  const notes: string[] = []

  for (const raw of list(value)) {
    const note = raw.replace(CONTROL, "").trim().slice(0, MAX_NOTE_LENGTH).trim()
    const key = note.toLowerCase()

    if (!isFinderNote(note) || seen.has(key)) {
      continue
    }
    seen.add(key)
    notes.push(note)

    if (notes.length === MAX_NOTES) {
      break
    }
  }

  return notes
}

/**
 * Reads the finder from URL params. Nothing outside the family vocabulary or
 * the gender list survives, so the URL cannot ask for anything else.
 */
export const parseFinderState = (params: Params): FinderState => {
  const families = unique(
    list(params.family).flatMap((slug) => {
      const family = familyFromSlug(slug)
      return family ? [family.label] : []
    })
  ).slice(0, FRAGRANCE_FAMILIES.length)

  const genders = unique(
    list(params.gender).filter((g): g is FinderGender =>
      (FINDER_GENDERS as readonly string[]).includes(g)
    )
  )

  return {
    families,
    match: single(params.match) === "all" ? "all" : "any",
    genders,
    inStock: single(params.stock) === "1",
    notes: parseNotes(params.notes),
  }
}

/** Search string to params, keeping repeated keys as arrays. */
export const paramsFromSearch = (search: string): Params => {
  const params: Record<string, string | string[]> = Object.create(null)

  new URLSearchParams(search).forEach((value, key) => {
    const current = params[key]
    params[key] =
      current === undefined
        ? value
        : Array.isArray(current)
          ? [...current, value]
          : [current, value]
  })

  return params
}

/** `?family=woody,oud&match=all...`, or "" when nothing is selected. */
export const serializeFinderState = (state: FinderState): string => {
  const parts: string[] = []
  const slugs = state.families.flatMap((label) => {
    const family = FRAGRANCE_FAMILIES.find((f) => f.label === label)
    return family ? [family.slug] : []
  })

  if (slugs.length) parts.push(`family=${slugs.join(",")}`)
  if (state.match === "all") parts.push("match=all")
  if (state.genders.length) parts.push(`gender=${state.genders.join(",")}`)
  if (state.inStock) parts.push("stock=1")
  if (state.notes.length) {
    parts.push(`notes=${state.notes.map(encodeURIComponent).join(",")}`)
  }

  return parts.length ? `?${parts.join("&")}` : ""
}

/**
 * The finder as Algolia-style `facetFilters`, the one filter input the Medusa
 * adapter translates (it never reads a `filters` string). Inner arrays are OR
 * groups and the outer array is AND, so match any is one `$in` group and match
 * all is one clause per family.
 */
export const finderToFacetFilters = (
  state: FinderState
): Array<string | string[]> => {
  const filters: Array<string | string[]> = []
  const facet = (attribute: string, value: string) => `${attribute}:${value}`

  if (state.match === "all") {
    for (const family of state.families) {
      filters.push(facet(FINDER_FAMILY_ATTRIBUTE, family))
    }
  } else if (state.families.length) {
    filters.push(state.families.map((f) => facet(FINDER_FAMILY_ATTRIBUTE, f)))
  }
  if (state.genders.length) {
    filters.push(state.genders.map((g) => facet(FINDER_GENDER_ATTRIBUTE, g)))
  }
  if (state.inStock) {
    filters.push(facet(FINDER_STOCK_ATTRIBUTE, "true"))
  }
  if (state.notes.length) {
    filters.push(state.notes.map((n) => facet(FINDER_NOTES_ATTRIBUTE, n)))
  }

  return filters
}
