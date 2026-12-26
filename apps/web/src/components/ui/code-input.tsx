import { useEffect, useRef, type ComponentProps } from 'react'
import { OTPInput, REGEXP_ONLY_DIGITS } from 'input-otp'
import { cn } from '@/lib/utils'

const LENGTH = 6
const digitsIn = (text: string) => text.replace(/\D/g, '').slice(0, LENGTH)

/**
 * Six boxes for an emailed code. One real input sits over them, so typing,
 * pasting, selecting and filling the code in from an email all work.
 */
export function CodeInput({
  value,
  onChange,
  invalid = false,
  rejections,
  onComplete,
  className,
  ...props
}: {
  value: string
  onChange: (value: string) => void
  invalid?: boolean
  /** Raise it each time a code is refused: the boxes shake and select the code. */
  rejections: number
  /** Runs once all six digits are in, by typing, pasting or autofill. */
  onComplete?: () => void
} & Pick<
  ComponentProps<'input'>,
  'id' | 'name' | 'className' | 'disabled' | 'autoFocus' | 'aria-describedby'
>) {
  const input = useRef<HTMLInputElement>(null)
  const boxes = useRef<HTMLDivElement>(null)
  const seen = useRef(rejections)

  useEffect(() => {
    if (props.disabled || rejections === seen.current) return
    seen.current = rejections
    input.current?.focus()
    input.current?.select()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    boxes.current?.animate(
      { transform: [0, -7, 6, -4, 3, 0].map((x) => `translateX(${x}px)`) },
      { duration: 360, easing: 'ease-in-out' },
    )
  }, [rejections, props.disabled])

  // The library's own event misses a whole code pasted over another.
  const complete = useRef(onComplete)
  useEffect(() => {
    complete.current = onComplete
  })
  useEffect(() => {
    if (value.length === LENGTH) complete.current?.()
  }, [value])

  return (
    <div ref={boxes} className={className}>
      <OTPInput
        ref={input}
        value={value}
        onChange={onChange}
        maxLength={LENGTH}
        minLength={LENGTH}
        required
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern={REGEXP_ONLY_DIGITS}
        pasteTransformer={digitsIn}
        // A whole code replaces what was there, wherever the caret is.
        onPasteCapture={(event) => {
          const digits = digitsIn(event.clipboardData.getData('text'))
          if (props.disabled || digits.length < LENGTH) return
          event.preventDefault()
          event.stopPropagation()
          onChange(digits)
        }}
        aria-invalid={invalid}
        containerClassName="flex gap-2 has-[:disabled]:opacity-60"
        render={({ slots }) =>
          slots.map(({ char, isActive, hasFakeCaret }, index) => (
            <div
              key={index}
              aria-hidden
              className={cn(
                'relative flex h-14 min-w-0 flex-1 items-center justify-center rounded-md border border-border bg-surface text-2xl font-semibold tabular-nums shadow-sm transition-[border-color,box-shadow] duration-150',
                char && 'border-foreground-faint',
                isActive && 'z-10 border-ring ring-2 ring-ring/30',
                invalid && 'border-destructive text-destructive',
              )}
            >
              {char && (
                <span key={char} className="kd-digit">
                  {char}
                </span>
              )}
              {hasFakeCaret && <span className="kd-caret h-6 w-px bg-foreground" />}
            </div>
          ))
        }
        {...props}
      />
    </div>
  )
}
