const Radio = ({ checked, 'data-testid': dataTestId }: { checked: boolean, 'data-testid'?: string }) => {
  return (
    <>
      {/* Decorative: the enclosing Radio/RadioGroup option is the control, so this must not be an interactive element nested inside it. */}
      <span
        aria-hidden="true"
        data-state={checked ? "checked" : "unchecked"}
        className="group relative flex h-5 w-5 min-h-[44px] min-w-[44px] items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
        data-testid={dataTestId || 'radio-button'}
      >
        <div className="shadow-borders-base ring-1 ring-line-strong group-hover:shadow-borders-strong-with-shadow bg-paper group-data-[state=checked]:bg-charcoal group-data-[state=checked]:shadow-borders-interactive group-focus:!shadow-borders-interactive-with-focus group-disabled:!bg-line group-disabled:!shadow-borders-base flex h-[14px] w-[14px] items-center justify-center rounded-full transition-all motion-reduce:transition-none">
          {checked && (
            <span
              data-state={checked ? "checked" : "unchecked"}
              className="group flex items-center justify-center"
            >
              <div className="bg-ivory shadow-details-contrast-on-bg-interactive group-disabled:bg-line-strong rounded-full group-disabled:shadow-none h-1.5 w-1.5"></div>
            </span>
          )}
        </div>
      </span>
    </>
  )
}

export default Radio
