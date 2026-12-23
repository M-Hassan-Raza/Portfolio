import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import type { CSSProperties } from "react"
import { cn } from "@/lib/utils"

/** A slider with a finger-sized grip. `track` paints the groove it runs in. */
export function Slider({
  label,
  value,
  text,
  min,
  max,
  step,
  track,
  className,
  onChange,
  onCommit,
}: {
  label: string
  value: number
  /** The value in words, for screen readers. */
  text: string
  min: number
  max: number
  step: number
  track?: CSSProperties
  className?: string
  onChange: (value: number) => void
  onCommit?: (value: number) => void
}) {
  return (
    <SliderPrimitive.Root
      value={value}
      min={min}
      max={max}
      step={step}
      onValueChange={onChange}
      onValueCommitted={onCommit}
      thumbAlignment="edge"
      className={cn("w-full", className)}
    >
      <SliderPrimitive.Control className="flex h-11 w-full cursor-pointer touch-none items-center select-none">
        <SliderPrimitive.Track
          className="h-2.5 w-full rounded-full border border-line bg-paper-sunk"
          style={track}
        >
          <SliderPrimitive.Thumb
            aria-label={label}
            getAriaValueText={() => text}
            className="grid size-7 place-items-center rounded-full border-2 border-ink bg-paper-raised shadow-rest transition-[scale] duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink data-dragging:scale-115"
          />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}
