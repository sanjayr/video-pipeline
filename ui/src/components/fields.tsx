import { useEffect, useId, useState, type ReactNode } from "react"

import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FORMAT_INFO, shape } from "@/lib/format"
import { cn } from "@/lib/utils"

export function Field({
  label,
  hint,
  htmlFor,
  className,
  children,
}: {
  label: ReactNode
  hint?: ReactNode
  htmlFor?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label htmlFor={htmlFor} className="leading-snug text-foreground/85">
        {label}
      </Label>
      {children}
      {hint && <p className="text-[0.82rem] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** A number box that lets you clear it and type decimals without the value jumping about. */
export function NumberInput({
  value,
  onChange,
  whole = false,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: number
  onChange: (value: number) => void
  whole?: boolean
}) {
  const [text, setText] = useState(String(value))
  useEffect(() => {
    setText((current) => (current !== "" && Number(current) === value ? current : String(value)))
  }, [value])
  return (
    <Input
      {...props}
      type="number"
      inputMode={whole ? "numeric" : "decimal"}
      value={text}
      onChange={(event) => {
        setText(event.target.value)
        const number = Number(event.target.value)
        if (event.target.value !== "" && Number.isFinite(number)) onChange(whole ? Math.trunc(number) : number)
      }}
      onBlur={() => setText(String(value))}
    />
  )
}

export function Pick({
  id,
  value,
  onChange,
  options,
  disabled,
  label,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  options: [value: string, label: string][]
  disabled?: boolean
  /** Read out by screen readers when there is no visible label. */
  label?: string
}) {
  const all = options.some(([option]) => option === value) || !value ? options : [...options, [value, value] as [string, string]]
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        {all.map(([option, label]) => (
          <SelectItem key={option} value={option}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Tick boxes for video shapes. `rich` shows what each shape is for. */
export function FormatChecks({
  formats,
  chosen,
  onToggle,
  rich = false,
  empty,
}: {
  formats: string[]
  chosen: string[]
  onToggle: (format: string, on: boolean) => void
  rich?: boolean
  empty?: string
}) {
  const base = useId()
  if (!formats.length) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <div className={cn("grid gap-2.5", rich ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4" : "grid-cols-2 sm:flex sm:flex-wrap")}>
      {formats.map((format) => {
        const on = chosen.includes(format)
        const info = FORMAT_INFO[format]
        return (
          <label
            key={format}
            htmlFor={base + format}
            className={cn(
              "flex items-center gap-3 rounded-xl border bg-panel/60 transition select-none hover:border-primary/60",
              rich ? "p-3.5" : "px-3.5 py-2.5",
              on && "border-primary bg-primary/10",
            )}
          >
            <Checkbox id={base + format} checked={on} onCheckedChange={(state) => onToggle(format, state === true)} />
            {rich && info && (
              <span className="grid h-9 w-9 shrink-0 place-items-center" aria-hidden="true">
                <span
                  className={cn("rounded-[3px] border-2", on ? "border-primary-soft" : "border-muted-foreground/60")}
                  style={info.ratio >= 1 ? { width: 32, height: 32 / info.ratio } : { height: 32, width: 32 * info.ratio }}
                />
              </span>
            )}
            <span className="min-w-0 leading-snug">
              <span className="font-medium">{shape(format)}</span>
              {info && <span className="text-muted-foreground"> {info.name}</span>}
              {rich && info && <span className="block text-[0.82rem] text-muted-foreground">{info.use}</span>}
            </span>
          </label>
        )
      })}
    </div>
  )
}
