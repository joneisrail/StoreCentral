import { clx } from "@medusajs/ui"
import { Transition, motion } from "motion/react"
const aiFragranceIcon = "data:image/png;base64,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"

type LogoBoxProps = {
  className?: string
  checked?: boolean
  containerTransition?: Transition
  pathTransition?: Transition
}

export const LogoBox = ({
  className,
  checked,
  containerTransition = {
    duration: 0.8,
    delay: 0.5,
    ease: [0, 0.71, 0.2, 1.01],
  },
  pathTransition = {
    duration: 0.8,
    delay: 0.6,
    ease: [0.1, 0.8, 0.2, 1.01],
  },
}: LogoBoxProps) => {
  return (
    <div
      className={clx(
        "relative flex size-14 items-center justify-center rounded-xl bg-ui-button-neutral shadow-buttons-neutral",
        "after:button-neutral-gradient after:inset-0 after:content-['']",
        className
      )}
    >
      {checked && (
        <motion.div
          className="absolute -right-[5px] -top-1 flex size-5 items-center justify-center rounded-full border-[0.5px] border-[rgba(3,7,18,0.2)] bg-[#3B82F6] bg-gradient-to-b from-white/0 to-white/20 shadow-[0px_1px_2px_0px_rgba(3,7,18,0.12),0px_1px_2px_0px_rgba(255,255,255,0.10)_inset,0px_-1px_5px_0px_rgba(255,255,255,0.10)_inset,0px_0px_0px_0px_rgba(3,7,18,0.06)_inset]"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={containerTransition}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
          >
            <motion.path
              d="M5.8335 10.4167L9.16683 13.75L14.1668 6.25"
              stroke="white"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={pathTransition}
            />
          </svg>
        </motion.div>
      )}
      <img
        src={aiFragranceIcon}
        alt=""
        className="relative size-9 drop-shadow-sm"
      />
    </div>
  )
}
