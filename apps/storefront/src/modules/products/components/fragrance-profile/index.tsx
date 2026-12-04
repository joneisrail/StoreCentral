import { familyHref } from "@lib/fragrance-families"
import {
  toFamilyItems,
  type FamilyItem,
  type FragranceProfile,
} from "@lib/util/fragrance-profile"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const NOTE_GROUPS: Array<{ label: string; key: "top" | "middle" | "base" }> = [
  { label: "Top notes", key: "top" },
  { label: "Middle notes", key: "middle" },
  { label: "Base notes", key: "base" },
]

const FamilyValues = ({ items }: { items: FamilyItem[] }) => (
  <>
    {items.map((item, index) => (
      <span key={item.label}>
        {index > 0 && ", "}
        {item.slug ? (
          <LocalizedClientLink
            href={familyHref(item.slug)}
            className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-gold-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2"
          >
            {item.label}
          </LocalizedClientLink>
        ) : (
          item.label
        )}
      </span>
    ))}
  </>
)

const FragranceProfileSection = ({ profile }: { profile: FragranceProfile }) => {
  if (profile.isEmpty) {
    return null
  }

  const rows: Array<{ label: string; value: React.ReactNode }> = [
    {
      label: "Family",
      value: profile.family && (
        <FamilyValues items={toFamilyItems(profile.family)} />
      ),
    },
    { label: "Gender", value: profile.gender },
    { label: "Concentration", value: profile.concentration },
  ].filter((row) => row.value)

  const groups = NOTE_GROUPS.filter((group) => profile[group.key].length > 0)

  return (
    <section aria-labelledby="fragrance-profile-heading">
      <h2
        id="fragrance-profile-heading"
        className="font-serif text-xl text-charcoal"
      >
        Fragrance profile
      </h2>
      {rows.length > 0 && (
        <dl className="mt-4 grid gap-y-3">
          {rows.map((row) => (
            <div key={row.label} className="flex gap-x-4 text-sm">
              <dt className="w-32 shrink-0 text-warm-grey">{row.label}</dt>
              <dd className="text-charcoal">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {groups.length > 0 && (
        <div
          data-testid="fragrance-notes"
          className="mt-6 grid grid-cols-1 divide-y divide-line border-y border-line small:grid-cols-3 small:divide-x small:divide-y-0"
        >
          {groups.map((group) => (
            <div
              key={group.key}
              className="min-w-0 py-5 small:px-6 small:first:pl-0 small:last:pr-0"
            >
              <h3 className="font-serif text-lg text-charcoal">{group.label}</h3>
              <ul className="mt-3 grid gap-y-1 text-sm text-charcoal">
                {profile[group.key].map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default FragranceProfileSection
