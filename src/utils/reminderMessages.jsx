import { MessageSquare, Copy, Eye, X, Send, AlertTriangle, Calendar, Banknote, CreditCard, Smartphone, Info } from 'lucide-react';
import { useState } from 'react'
import { formatRupiah, formatDate } from '../utils/format'
import Button from '../components/Button'
import Card from '../components/Card'

/**
 * Automated reminder message generator
 * Generates professional WhatsApp messages for different billing scenarios
 */
export function generateReminderMessage(invoice, options = {}) {
  const {
    propertyName = 'Kos Anda',
    ownerName = 'Manajemen Kos',
    bankAccounts = [],
    includeBankInfo = true,
    tone = 'formal', // 'formal' | 'friendly' | 'firm'
    customMessage = '',
  } = options

  const tenantName = invoice.tenantNama || 'Penghuni'
  const roomNumber = invoice.kamarNomor || invoice.roomNumber || '?'
  const period = invoice.periode ? formatMonthYear(invoice.periode + '-01') : 'Bulan ini'
  const dueDate = invoice.dueDate ? formatDate(invoice.dueDate) : invoice.jatuhTempo || 'hari ini'
  const totalAmount = invoice.jumlah || invoice.totalAmount || invoice.amount || 0
  const paidAmount = invoice.terbayar || 0
  const remainingAmount = invoice.sisa || invoice.amount || totalAmount - paidAmount
  const daysLate = invoice.daysLate || 0
  const status = invoice.status || 'belum_bayar'

  const isLate = status === 'telat' || daysLate > 0
  const isPartial = status === 'sebagian' || paidAmount > 0
  const isDueToday = status === 'belum_bayar' && daysLate === 0

  const greetings = {
    formal: `Yth. ${tenantName},`,
    friendly: `Halo ${tenantName},`,
    firm: `${tenantName},`,
  }

  const openings = {
    formal: `Dengan hormat, kami dari ${propertyName} ingin mengingatkan sewa kamar ${roomNumber} untuk periode ${period}.`,
    friendly: `Kami dari ${propertyName} ingin mengingatkan tagihan sewa kamar ${roomNumber} untuk periode ${period}.`,
    firm: `Ini adalah pengingat resmi sewa kamar ${roomNumber} periode ${period} di ${propertyName}.`,
  }

  const statusText = isLate
    ? `Tagihan Anda telah **telat ${daysLate} hari** sejak tanggal ${dueDate}.`
    : isPartial
    ? `Tagihan Anda **belum lunas** (sudah dibayar sebagian Rp ${formatRupiah(paidAmount)}). Sisa yang harus dibayar:`
    : `Tagihan Anda **berjatuh tempo hari ini** (${dueDate}).`

  const amountText = isPartial
    ? `**Total Sewa:** Rp ${formatRupiah(totalAmount)}\n**Sudah Dibayar:** Rp ${formatRupiah(paidAmount)}\n**Sisa Tagihan:** Rp ${formatRupiah(remainingAmount)}`
    : `**Jumlah Tagihan:** Rp ${formatRupiah(remainingAmount)}`

  const bankInfoText = includeBankInfo && bankAccounts.length > 0
    ? `\n🏦 **Rekening Pembayaran:**\n${bankAccounts.map((acc, i) => `${i + 1}. ${acc.bankName} - ${acc.accountNumber} a.n. ${acc.accountHolder}`).join('\n')}`
    : ''

  const closingText = {
    formal: `\nMohon segera menyelesaikan pembayaran dan mengirimkan bukti transfer via WhatsApp ini untuk verifikasi. Terima kasih atas perhatian dan kerjasamanya.\n\nHormat kami,\n${ownerName}\n${propertyName}`,
    friendly: `\nSilakan bayar segera dan kirim bukti transfer ya. Kalau ada kendala, boleh chat kami langsung. Terima kasih! 🙏\n\nSalam,\n${ownerName}\n${propertyName}`,
    firm: `\nHarap segera melunasi pembayaran dan mengirimkan bukti transfer. Keterlambatan lebih lanjut akan dikenakan biaya tambahan sesuai ketentuan.\n\n${ownerName}\n${propertyName}`,
  }

  const customPart = customMessage ? `\n\n📝 **Catatan:** ${customMessage}` : ''

  return `${greetings[tone]}\n\n${openings[tone]}\n\n${statusText}\n\n${amountText}${bankInfoText}${customPart}${closingText[tone]}`
}

/**
 * Generate broadcast message for multiple invoices
 */
export function generateBroadcastMessage(invoices, options = {}) {
  const {
    propertyName = 'Kos Anda',
    ownerName = 'Manajemen Kos',
    bankAccounts = [],
    includeSummary = true,
  } = options

  const overdue = invoices.filter(inv => (inv.status === 'telat' || (inv.daysLate || 0) > 0))
  const partial = invoices.filter(inv => inv.status === 'sebagian')
  const dueToday = invoices.filter(inv => inv.status === 'belum_bayar' && !(inv.daysLate > 0))

  const totalOutstanding = invoices.reduce((sum, inv) => sum + (inv.sisa || inv.amount || 0), 0)

  let message = `📢 **PENGINGAT TAGIHAN MASSAL - ${propertyName.toUpperCase()}**\n\n`
  message += `Yth. Seluruh Penghuni,\n\n`
  message += `Kami mengingatkan tagihan sewa bulanan yang belum lunas per hari ini:\n\n`

  if (includeSummary) {
    message += `📊 **Ringkasan:**\n`
    if (overdue.length) message += `• ${overdue.length} kamar telat bayar\n`
    if (partial.length) message += `• ${partial.length} kamar bayar sebagian\n`
    if (dueToday.length) message += `• ${dueToday.length} kamar jatuh tempo hari ini\n`
    message += `• **Total tertunggak: Rp ${formatRupiah(totalOutstanding)}**\n\n`
  }

  message += `📋 **Detail per Kamar:**\n`
  invoices.forEach((inv, i) => {
    const tenant = inv.tenantNama || `Penghuni ${inv.kamarNomor || inv.roomNumber || i + 1}`
    const room = inv.kamarNomor || inv.roomNumber || '-'
    const period = inv.periode ? formatMonthYear(inv.periode + '-01') : 'Bulan ini'
    const remaining = inv.sisa || inv.amount || 0
    const statusLabel = inv.status === 'telat' ? `⛔ Telat ${inv.daysLate || 0} hr` : inv.status === 'sebagian' ? '⚠️ Sebagian' : '📅 Hari Ini'
    message += `${i + 1}. KMR ${room} - ${tenant} (${period}) ${statusLabel}: Rp ${formatRupiah(remaining)}\n`
  })

  if (bankAccounts.length > 0) {
    message += `\n🏦 **Rekening Pembayaran:**\n`
    bankAccounts.forEach((acc, i) => {
      message += `${i + 1}. ${acc.bankName} - ${acc.accountNumber} a.n. ${acc.accountHolder}\n`
    })
  }

  message += `\n✅ Mohon segera bayar & kirim bukti transfer ke WhatsApp ini.\n\n`
  message += `${ownerName}\n${propertyName}`

  return message
}

/**
 * Format month-year helper
 */
function formatMonthYear(dateStr) {
  const date = new Date(dateStr)
  return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
}

/**
 * Reminder Message Preview Modal Component
 */
export default function ReminderPreviewModal({ 
  isOpen, 
  onClose, 
  invoice, 
  invoices, // for broadcast
  mode = 'single', // 'single' | 'broadcast'
  bankAccounts = [],
  propertyName = 'Kos Anda',
  ownerName = 'Manajemen Kos',
  onCopy,
  onSend,
}) {
  const [tone, setTone] = useState('formal')
  const [customMessage, setCustomMessage] = useState('')
  const [copied, setCopied] = useState(false)

  if (!isOpen) return null

  const message = mode === 'broadcast'
    ? generateBroadcastMessage(invoices, { bankAccounts, propertyName, ownerName })
    : generateReminderMessage(invoice, { tone, bankAccounts, customMessage, propertyName, ownerName })

  const copyToClipboard = () => {
    navigator.clipboard.writeText(message)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    onCopy?.(message)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="w-full max-w-2xl bg-surface rounded-2xl shadow-xl max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-line flex items-center justify-between sticky top-0 bg-surface z-10">
          <h2 className="text-lg font-bold text-ink">
            {mode === 'broadcast' ? '📢 Pratinjau Broadcast Massal' : '📱 Pratinjau Pesan Pengingat'}
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose} icon={<X className="w-5 h-5" />} aria-label="Tutup" />
        </div>

        {/* Tone Selector (single mode only) */}
        {mode === 'single' && (
          <div className="p-4 border-b border-line bg-surface-container-low">
            <label className="text-sm font-semibold text-ink block mb-2">Tone Pesan:</label>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {[
                { value: 'formal', label: 'Formal 👔', desc: 'Bahasa baku, sopan resmi' },
                { value: 'friendly', label: 'Ramah 😊', desc: 'Santai, dekat dengan penghuni' },
                { value: 'firm', label: 'Tegas ⚠️', desc: 'Keras, untuk yang sering telat' },
              ].map(t => (
                <Button
                  key={t.value}
                  variant={tone === t.value ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setTone(t.value)}
                  className="whitespace-nowrap"
                >
                  {t.label}
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Custom Message Input (single mode only) */}
        {mode === 'single' && (
          <div className="p-4 border-b border-line">
            <label className="text-sm font-semibold text-ink block mb-2">
              Tambah Catatan Khusus (Opsional):
            </label>
            <textarea
              value={customMessage}
              onChange={e => setCustomMessage(e.target.value)}
              rows={2}
              className="w-full p-3 rounded-lg bg-surface-container-low border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
              placeholder="Contoh: Tolong dibayar sebelum Jumat agar tidak kena denda."
            />
          </div>
        )}

        {/* Message Preview */}
        <div className="flex-1 overflow-y-auto p-4">
          <Card padding="none" className="m-0 border border-line/50 rounded-xl overflow-hidden">
            <div className="p-4 bg-surface-container-low border-b border-line flex items-center justify-between">
              <span className="text-sm font-semibold text-ink flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-primary-600" />
                Pratinjau WhatsApp
              </span>
              <span className="text-xs text-muted">{message.length} karakter</span>
            </div>
            <div className="p-4 bg-white/5 min-h-[200px] max-h-[400px] overflow-y-auto font-mono text-sm leading-relaxed text-ink whitespace-pre-wrap">
              {message}
            </div>
          </Card>

          {/* Info Box */}
          <div className="mt-4 p-3 rounded-lg bg-primary-50 border border-primary-100 flex items-start gap-3">
            <Info className="w-5 h-5 text-primary-600 shrink-0 mt-0.5" />
            <div className="text-sm text-primary-800">
              <p className="font-semibold mb-1">Tips Penggunaan:</p>
              <ul className="list-disc list-inside space-y-1 text-xs">
                <li>Klik "Salin" lalu buka WhatsApp → paste di chat penghuni</li>
                <li>Ganti tone sesuai karakter penghuni (formal/ramah/tegas)</li>
                <li>Tambah catatan khusus jika perlu (misal: deadline, denda)</li>
                <li>Pastikan nomor rekening sudah benar sebelum kirim</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-line bg-surface-container-low flex items-center justify-end gap-3">
          <Button variant="secondary" onClick={copyToClipboard} icon={<Copy className="w-4 h-4" />}>
            {copied ? '✓ Tersalin' : 'Salin Pesan'}
          </Button>
          <Button 
            variant="primary" 
            onClick={() => { onSend?.(message); onClose(); }} 
            icon={<Send className="w-4 h-4" />}
          >
            Kirim via WhatsApp
          </Button>
        </div>
      </div>
    </div>
  )
}

/**
 * Automated Billing Scheduler - runs daily to check for due/overdue invoices
 * Can be called from a cron job or scheduled function
 */
export async function runAutomatedBillingCheck({ 
  getInvoicesFn, 
  sendWhatsAppFn, 
  settings = {} 
}) {
  const {
    propertyName = 'Kos Anda',
    reminderDaysBefore = [3, 1], // reminder 3 days & 1 day before due
    overdueReminderDays = [1, 3, 7], // reminder 1, 3, 7 days after overdue
    bankAccounts = [],
    tone = 'formal',
  } = settings

  const today = new Date()
  const invoices = await getInvoicesFn()
  
  const results = {
    remindersSent: 0,
    overdueNotices: 0,
    errors: [],
  }

  for (const invoice of invoices) {
    if (invoice.status === 'lunas') continue

    const dueDate = new Date(invoice.dueDate || invoice.jatuhTempo)
    const daysUntilDue = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24))
    const daysOverdue = Math.abs(Math.min(0, daysUntilDue))

    // Send upcoming reminders
    if (daysUntilDue > 0 && reminderDaysBefore.includes(daysUntilDue)) {
      try {
        const message = generateReminderMessage(invoice, {
          propertyName,
          bankAccounts,
          tone: 'friendly',
          customMessage: `Ini adalah pengingat ${daysUntilDue} hari sebelum jatuh tempo (${formatDate(dueDate)}).`,
        })
        await sendWhatsAppFn(invoice.noHp || invoice.tenantPhone, message)
        results.remindersSent++
      } catch (err) {
        results.errors.push({ invoice: invoice.id, error: err.message })
      }
    }

    // Send overdue notices
    if (daysOverdue > 0 && overdueReminderDays.includes(daysOverdue)) {
      try {
        const message = generateReminderMessage(invoice, {
          propertyName,
          bankAccounts,
          tone: daysOverdue >= 7 ? 'firm' : 'formal',
          customMessage: `Tagihan sudah telat ${daysOverdue} hari. ${daysOverdue >= 7 ? 'Akan dikenakan denda keterlambatan.' : 'Mohon segera dibayar.'}`,
        })
        await sendWhatsAppFn(invoice.noHp || invoice.tenantPhone, message)
        results.overdueNotices++
      } catch (err) {
        results.errors.push({ invoice: invoice.id, error: err.message })
      }
    }
  }

  return results
}
