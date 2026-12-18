import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, ChevronRight, Upload, X } from 'lucide-react'
import { themeColors } from '../src/theme.js'
import { useEditor } from './store.js'

export function Page({ title, intro, actions, children }) {
  return (
    <div>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-[20px] leading-tight">{title}</h2>
          {intro && <p className="mt-1 max-w-md text-sm text-mid">{intro}</p>}
        </div>
        {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
      </div>
      <div className="space-y-5">{children}</div>
    </div>
  )
}

export function DetailHeader({ back, onBack, title, meta, actions }) {
  return (
    <div className="mb-6">
      <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 font-ui text-xs font-medium text-mid hover:text-ink">
        <ArrowLeft className="size-3.5" /> {back}
      </button>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="truncate text-[20px] leading-tight">{title}</h2>
          {meta && <p className="mt-1 font-mono text-xs text-mid">{meta}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
    </div>
  )
}

export function Group({ title, children }) {
  return (
    <div className="space-y-4 border-t border-line pt-4">
      {title && <h3 className="font-mono text-xs font-medium text-ink">{title}</h3>}
      {children}
    </div>
  )
}

export function List({ children, empty }) {
  const items = [children].flat().filter(Boolean)
  if (!items.length) return <p className="border-y border-line py-6 text-center text-sm text-mid">{empty}</p>
  return <div className="border-t border-line">{items}</div>
}

export function ListRow({ title, meta, lead, onClick, actions, muted }) {
  return (
    <div className="group flex cursor-pointer items-center gap-3 border-b border-line py-2.5 hover:bg-black/[0.03]" onClick={onClick}>
      {lead && <div className="flex w-5 shrink-0 justify-center pl-1">{lead}</div>}
      <div className="min-w-0 flex-1">
        <div className={`truncate text-[15px] ${muted ? 'text-mid' : ''}`}>{title}</div>
        {meta && <div className="truncate font-mono text-[11px] text-mid">{meta}</div>}
      </div>
      <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
        {actions}
      </div>
      <ChevronRight className="size-4 shrink-0 text-mid opacity-50 group-hover:opacity-100" />
    </div>
  )
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <div className={className}>
      {label && <label className="mb-1.5 block font-mono text-[11px] text-mid">{label}</label>}
      {hint && <p className="-mt-0.5 mb-2 text-xs text-mid">{hint}</p>}
      {children}
    </div>
  )
}

export function Row({ children }) {
  return <div className="grid grid-cols-2 gap-3">{children}</div>
}

const inputClass =
  'w-full rounded-sm border border-line bg-white px-2.5 py-1.5 text-sm text-ink outline-none transition-colors hover:border-black/30 focus:border-ink placeholder:text-neutral-400'

export function TextInput({ value, onChange, mono, ...props }) {
  return (
    <input
      type="text"
      className={`${inputClass} ${mono ? 'font-mono text-[13px]' : ''}`}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      {...props}
    />
  )
}

export function CommitInput({ value, onCommit, mono }) {
  const [text, setText] = useState(value ?? '')
  useEffect(() => setText(value ?? ''), [value])
  const commit = () => (text.trim() && text.trim() !== value ? onCommit(text.trim()) : setText(value ?? ''))
  return (
    <input
      type="text"
      className={`${inputClass} ${mono ? 'font-mono text-[13px]' : ''}`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
    />
  )
}

export function TextArea({ value, onChange, rows = 5, ...props }) {
  return (
    <textarea
      className={`${inputClass} resize-y leading-relaxed`}
      rows={rows}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      {...props}
    />
  )
}

export function NumberInput({ value, onChange, step = 'any', ...props }) {
  const [text, setText] = useState(value ?? '')
  useEffect(() => setText(value ?? ''), [value])
  return (
    <input
      type="number"
      step={step}
      className={`${inputClass} font-mono text-[13px]`}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        if (e.target.value === '') onChange(undefined)
        else if (!isNaN(e.target.valueAsNumber)) onChange(e.target.valueAsNumber)
      }}
      {...props}
    />
  )
}

export function Select({ value, onChange, options, placeholder, mono }) {
  return (
    <select
      className={`${inputClass} ${mono ? 'font-mono text-[13px]' : ''}`}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || undefined)}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => {
        const [v, l] = Array.isArray(o) ? o : [o, o]
        return (
          <option key={v} value={v}>
            {l}
          </option>
        )
      })}
    </select>
  )
}

export function Checkbox({ checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" className="size-4 accent-ink" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

export function MultiSelect({ value = [], onChange, options, empty = 'Nothing to choose from' }) {
  if (!options.length) return <p className="text-xs text-mid">{empty}</p>
  const toggle = (o) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])
  return (
    <div className="flex max-h-44 flex-wrap gap-1.5 overflow-auto">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => toggle(o)}
          className={`rounded-full border px-2.5 py-0.5 font-ui text-xs font-medium transition-colors ${
            value.includes(o) ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-black/30'
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  )
}

export function Button({ children, onClick, variant = 'default', icon, className = '', ...props }) {
  const styles = {
    default: 'border border-line bg-white text-ink hover:border-ink',
    primary: 'border border-ink bg-ink text-white hover:bg-black',
    ghost: 'border border-transparent text-mid hover:text-ink',
    danger: 'border border-transparent text-mid hover:text-red-700',
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-sm ${icon ? 'p-1' : 'px-2.5 py-1'} font-ui text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function Swatch({ color, hollow }) {
  const colors = themeColors(useEditor((s) => s.config?.theme))
  const c = colors[color] ?? color ?? '#cccccc'
  return <span className="inline-block size-3 shrink-0 rounded-full border-2" style={{ borderColor: c, background: hollow ? 'transparent' : c }} />
}

export function ColorPicker({ value, onChange, allowClear = true }) {
  const colors = themeColors(useEditor((s) => s.config?.theme))
  const hex = colors[value] ?? value
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {Object.entries(colors).map(([name, c]) => (
        <button
          key={name}
          type="button"
          title={name}
          onClick={() => onChange(name)}
          className={`size-5 rounded-full ring-offset-2 ${value === name ? 'ring-2 ring-ink' : 'ring-1 ring-black/10'}`}
          style={{ background: c }}
        />
      ))}
      <input
        type="color"
        className="size-5 cursor-pointer rounded-full border-0 bg-transparent p-0"
        value={/^#[0-9a-f]{6}$/i.test(hex ?? '') ? hex : '#333333'}
        onChange={(e) => onChange(e.target.value)}
        title="Custom colour"
      />
      <span className="ml-1 font-mono text-[11px] text-mid">{value ?? 'none'}</span>
      {allowClear && value && (
        <button type="button" onClick={() => onChange(undefined)} className="text-mid hover:text-ink" title="Clear">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  )
}

export function UploadButton({ accept, onFile, icon: Icon = Upload, children = 'Upload' }) {
  const input = useRef(null)
  return (
    <>
      <Button onClick={() => input.current.click()}>
        <Icon className="size-3.5" /> {children}
      </Button>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          if (e.target.files[0]) onFile(e.target.files[0])
          e.target.value = ''
        }}
      />
    </>
  )
}

export function round(n, places) {
  const f = 10 ** places
  return Math.round(n * f) / f
}
