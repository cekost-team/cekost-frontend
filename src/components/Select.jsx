import { useId } from 'react'
import { ChevronDown } from 'lucide-react'

/**
 * Komponen Select - Acuan CeKost Design System
 * Memiliki perilaku label, error, helperText, prefix, dan aksesibilitas selaras dengan Input.
 *
 * @param {Object} props
 * @param {string} [props.label=''] - Label kolom dropdown di atas
 * @param {string} [props.name] - Atribut name HTML select
 * @param {string} [props.id] - ID elemen select (otomatis via useId jika kosong)
 * @param {string | number} [props.value] - Nilai controlled select
 * @param {function} [props.onChange] - Handler perubahan nilai
 * @param {string} [props.error=''] - Pesan galat validasi
 * @param {string} [props.helperText=''] - Pesan bantuan di bawah select
 * @param {boolean} [props.required=false] - Penanda wajib diisi
 * @param {boolean} [props.disabled=false] - Status nonaktif
 * @param {import('react').ReactNode} [props.prefix=null] - Ikon atau awalan di kiri dropdown
 * @param {boolean} [props.fullWidth=true] - Lebar memenuhi kontainer
 * @param {string} [props.className=''] - Kelas Tailwind tambahan pada pembungkus luar
 * @param {import('react').ReactNode} props.children - Opsi <option>
 */
export default function Select({
  label = '',
  name,
  id,
  value,
  onChange,
  error = '',
  helperText = '',
  required = false,
  disabled = false,
  prefix = null,
  fullWidth = true,
  className = '',
  children,
  ...restProps
}) {
  const autoId = useId()
  const selectId = id || autoId
  const errorId = `${selectId}-error`
  const helperId = `${selectId}-helper`

  const hasError = Boolean(error)
  const describedBy = hasError ? errorId : helperText ? helperId : undefined

  return (
    <div
      className={`flex flex-col gap-1.5 ${fullWidth ? 'w-full' : 'w-auto'} ${className}`.trim()}
    >
      {label && (
        <label
          htmlFor={selectId}
          className="flex items-center justify-between text-sm font-medium text-ink"
        >
          <span>{label}</span>
          {required && (
            <span className="text-xs text-muted font-normal">Wajib</span>
          )}
        </label>
      )}

      <div className="relative flex items-center">
        {prefix && (
          <div className="absolute left-3.5 flex items-center pointer-events-none text-muted">
            {prefix}
          </div>
        )}

        <select
          id={selectId}
          name={name}
          value={value}
          onChange={onChange}
          disabled={disabled}
          required={required}
          aria-invalid={hasError ? 'true' : 'false'}
          aria-describedby={describedBy}
          className={`h-11 w-full rounded-control bg-surface text-ink text-sm transition-colors border appearance-none cursor-pointer focus:outline-none focus:ring-1 ${
            prefix ? 'pl-11' : 'pl-3.5'
          } pr-10 ${
            hasError
              ? 'border-status-late focus:border-status-late focus:ring-status-late'
              : 'border-line focus:border-primary-500 focus:ring-primary-500'
          } ${disabled ? 'opacity-50 cursor-not-allowed bg-app-bg' : ''}`.trim()}
          {...restProps}
        >
          {children}
        </select>

        <ChevronDown
          aria-hidden="true"
          className="w-4 h-4 text-muted pointer-events-none absolute right-3.5"
        />
      </div>

      {hasError ? (
        <p id={errorId} className="text-xs text-status-late font-medium mt-0.5">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-xs text-muted mt-0.5">
          {helperText}
        </p>
      ) : null}
    </div>
  )
}
