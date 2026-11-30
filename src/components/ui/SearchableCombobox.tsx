import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { LiquidIcon } from './LiquidPrimitives'

interface SearchableComboboxProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: string[]
  placeholder?: string
  helperText?: string
  required?: boolean
  maxVisibleOptions?: number
}

function renderHighlightedOption(option: string, query: string) {
  const cleanQuery = query.trim()
  if (!cleanQuery) return option

  const lowerOption = option.toLowerCase()
  const lowerQuery = cleanQuery.toLowerCase()
  const idx = lowerOption.indexOf(lowerQuery)
  if (idx === -1) return option

  const before = option.slice(0, idx)
  const match = option.slice(idx, idx + cleanQuery.length)
  const after = option.slice(idx + cleanQuery.length)

  return (
    <>
      {before}
      <mark className="rounded-md border border-[var(--prism-violet-border)] bg-[var(--prism-violet-soft)] px-1 font-semibold text-[var(--prism-violet-ink)]">
        {match}
      </mark>
      {after}
    </>
  )
}

export function SearchableCombobox({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  helperText,
  required = false,
  maxVisibleOptions = 40,
}: SearchableComboboxProps) {
  const listboxId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1)

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
        setHighlightedIndex(-1)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const filteredOptions = useMemo(() => {
    const query = value.trim().toLowerCase()
    if (!query) return options.slice(0, maxVisibleOptions)

    const startsWithMatches: string[] = []
    const containsMatches: string[] = []

    for (const opt of options) {
      const lower = opt.toLowerCase()
      if (lower.startsWith(query)) {
        startsWithMatches.push(opt)
      } else if (lower.includes(query)) {
        containsMatches.push(opt)
      }
      if (startsWithMatches.length + containsMatches.length >= maxVisibleOptions * 2) {
        break
      }
    }

    return [...startsWithMatches, ...containsMatches].slice(0, maxVisibleOptions)
  }, [options, value, maxVisibleOptions])

  useEffect(() => {
    if (!open || highlightedIndex < 0) return
    const activeItem = listRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${highlightedIndex}"]`,
    )
    activeItem?.scrollIntoView({ block: 'nearest' })
  }, [highlightedIndex, open])

  const activeDescendantId =
    open && highlightedIndex >= 0 && highlightedIndex < filteredOptions.length
      ? `${listboxId}-opt-${highlightedIndex}`
      : undefined

  return (
    <div ref={containerRef} className="relative min-w-0">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-semibold text-[var(--ink-primary)]">
          {label}
        </label>
        {helperText && (
          <span className="liquid-badge-blue rounded-full px-2.5 py-0.5 font-mono-data text-[10px] font-semibold">
            {helperText}
          </span>
        )}
      </div>

      <div className="group relative mt-1.5">
        <span className="pointer-events-none absolute left-2 top-1/2 z-[3] -translate-y-1/2">
          <LiquidIcon icon={Search} size="xs" tone={open ? 'violet' : 'blue'} />
        </span>

        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeDescendantId}
          autoComplete="off"
          required={required}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value)
            setOpen(true)
            setHighlightedIndex(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false)
              setHighlightedIndex(-1)
              return
            }
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setOpen(true)
              setHighlightedIndex((prev) =>
                filteredOptions.length === 0 ? -1 : (prev + 1) % filteredOptions.length,
              )
              return
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault()
              setOpen(true)
              setHighlightedIndex((prev) =>
                filteredOptions.length === 0
                  ? -1
                  : prev <= 0
                    ? filteredOptions.length - 1
                    : prev - 1,
              )
              return
            }
            if (e.key === 'Enter' && open && highlightedIndex >= 0) {
              const chosen = filteredOptions[highlightedIndex]
              if (chosen) {
                e.preventDefault()
                onChange(chosen)
                setOpen(false)
                setHighlightedIndex(-1)
              }
            }
          }}
          placeholder={placeholder}
          className="min-h-[48px] w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] py-2 pl-11 pr-20 text-sm text-[var(--ink-primary)]"
        />

        <div className="absolute inset-y-0 right-1.5 z-[3] flex items-center gap-1">
          {value && (
            <button
              type="button"
              data-liquid=""
              aria-label={`Hapus isian ${label}`}
              onClick={() => {
                onChange('')
                setOpen(true)
                setHighlightedIndex(-1)
              }}
              className="liquid-glass-pill flex h-8 w-8 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--danger-ink)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            data-liquid=""
            aria-label={`Buka daftar ${label}`}
            onClick={() => setOpen((v) => !v)}
            className="liquid-glass-pill flex h-8 w-8 items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {open && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-label={`Daftar pilihan ${label}`}
          data-liquid=""
          className="liquid-glass-popover absolute z-40 mt-2 max-h-64 w-full overflow-y-auto rounded-3xl p-1.5"
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt, idx) => {
              const selected = opt.toLowerCase() === value.trim().toLowerCase()
              const highlighted = idx === highlightedIndex
              return (
                <li
                  key={opt}
                  id={`${listboxId}-opt-${idx}`}
                  data-option-index={idx}
                  role="option"
                  aria-selected={selected}
                >
                  <button
                    type="button"
                    data-liquid=""
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => {
                      onChange(opt)
                      setOpen(false)
                      setHighlightedIndex(-1)
                    }}
                    className={`liquid-card-interactive flex min-h-[42px] w-full items-center justify-between gap-2 rounded-2xl px-3 py-1.5 text-left text-sm transition-all duration-150 ${
                      selected
                        ? 'liquid-active-droplet font-semibold text-[var(--ink-primary)]'
                        : highlighted
                          ? 'bg-[var(--bg-subtle)]/75 text-[var(--ink-primary)]'
                          : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]/60'
                    }`}
                  >
                    <span className="relative z-[2] min-w-0 flex-1 truncate">
                      {renderHighlightedOption(opt, value)}
                    </span>
                    {selected && (
                      <span className="relative z-[2]">
                        <LiquidIcon icon={Check} size="xs" tone="mint" />
                      </span>
                    )}
                  </button>
                </li>
              )
            })
          ) : (
            <li className="rounded-2xl px-3.5 py-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
              Tidak ditemukan di daftar SNPMB. Kamu tetap bisa melanjutkan dengan isian{' '}
              <strong className="font-semibold text-[var(--ink-primary)]">
                &ldquo;{value.trim()}&rdquo;
              </strong>
              .
            </li>
          )}
        </ul>
      )}
    </div>
  )
}