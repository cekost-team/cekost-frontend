import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'

export default function RealTimeClock({ className = '', showSeconds = true, showDate = true, size = 'md' }) {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  const timeString = `${now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: showSeconds ? '2-digit' : undefined,
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).replaceAll('.', ':')} WIB`

  const dateString = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Jakarta',
  })

  const sizeClasses = {
    sm: 'text-xs leading-4',
    md: 'text-sm leading-5',
    lg: 'text-base leading-6',
    xl: 'text-lg leading-7',
  }

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
    xl: 'w-6 h-6',
  }

  return (
    <div className={`flex flex-col items-start gap-0.5 shrink-0 whitespace-nowrap ${className}`}>
      <div className="flex items-center gap-1.5">
        <Clock className={`${iconSizes[size]} text-primary-600`} aria-hidden="true" />
        <span className={`font-mono font-semibold tabular-nums text-ink ${sizeClasses[size]}`}>
          {timeString}
        </span>
      </div>
      {showDate && (
        <span className={`text-muted ml-5.5 ${sizeClasses[size].replace('text-sm', 'text-xs').replace('text-base', 'text-sm')}`}>
          {dateString}
        </span>
      )}
    </div>
  )
}