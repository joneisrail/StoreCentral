import { useId } from "react"
import { Label, RadioGroup, Text, clx } from "@modules/common/components/ui"
type FilterRadioGroupProps = {
  title: string
  items: {
    value: string
    label: string
  }[]
  value: string
  handleChange: (value: string) => void
  "data-testid"?: string
}

const FilterRadioGroup = ({
  title,
  items,
  value,
  handleChange,
  "data-testid": dataTestId,
}: FilterRadioGroupProps) => {
  const groupName = useId()

  return (
    <div className="flex gap-x-3 flex-col gap-y-3">
      <Text className="text-xs font-medium uppercase tracking-widest text-gold-deep">
        {title}
      </Text>
      <RadioGroup data-testid={dataTestId}>
        {items?.map((i) => (
          <div
            key={i.value}
            className="flex items-center rounded-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-deep has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-ivory"
          >
            <RadioGroup.Item
              checked={i.value === value}
              onChange={() => handleChange(i.value)}
              className="sr-only"
              name={groupName}
              id={`${groupName}-${i.value}`}
              value={i.value}
            />
            <Label
              htmlFor={`${groupName}-${i.value}`}
              className={clx(
                "!txt-compact-small !transform-none text-warm-grey hover:cursor-pointer",
                {
                  "!text-charcoal underline decoration-gold-deep decoration-2 underline-offset-4":
                    i.value === value,
                }
              )}
              data-testid="radio-label"
              data-active={i.value === value}
            >
              {i.label}
            </Label>
          </div>
        ))}
      </RadioGroup>
    </div>
  )
}

export default FilterRadioGroup
