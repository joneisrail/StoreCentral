/**
 * Horizontal overflow: the document scrolls sideways. A sample that measured nothing (zero client width)
 * is reported as overflow with a "not measured" offender, never as a pass.
 * @param {{ clientWidth: number, scrollWidth: number, offenders: string[] }} sample
 * @returns {{ overflow: boolean, offenders: string[] }}
 */
export function evaluateOverflow(sample) {
  if (!sample || !(sample.clientWidth > 0)) return { overflow: true, offenders: ["not measured"] }
  return { overflow: sample.scrollWidth > sample.clientWidth + 1, offenders: sample.offenders ?? [] }
}
