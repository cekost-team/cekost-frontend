import { useEffect, useState } from 'react';
import { Copy, Send, Smartphone, X } from 'lucide-react';
import Button from '../components/Button';
import Card from '../components/Card';
import { generateBroadcastMessage, generateReminderMessage } from './reminderText';

// Modal pratinjau pesan pengingat WhatsApp (satu penghuni atau broadcast grup).
export default function ReminderPreviewModal({
  isOpen,
  onClose,
  invoice,
  invoices,
  mode = 'single',
  bankAccounts = [],
  propertyName = 'Kos Anda',
  ownerName = 'Manajemen Kos',
  onCopy,
  onSend,
}) {
  const [tone, setTone] = useState('formal');
  const [customMessage, setCustomMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');

  // Catatan khusus tidak boleh terbawa ke penghuni berikutnya.
  const [resetKey, setResetKey] = useState('');
  const currentResetKey = isOpen ? `${mode}-${invoice?.id || 'broadcast'}` : '';
  if (currentResetKey !== resetKey) {
    setResetKey(currentResetKey);
    setCustomMessage('');
    setCopied(false);
    setCopyError('');
    setTone('formal');
  }

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const message = mode === 'broadcast'
    ? generateBroadcastMessage(invoices || [], { bankAccounts, propertyName, ownerName })
    : generateReminderMessage(invoice, { tone, bankAccounts, customMessage, propertyName, ownerName });

  async function copyToClipboard() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setCopyError('');
      setTimeout(() => setCopied(false), 2000);
      onCopy?.(message);
    } catch {
      setCopyError('Gagal menyalin. Salin teks pratinjau secara manual.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center overflow-y-auto bg-ink/50 p-0 pt-10 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau pesan pengingat"
      onClick={onClose}
    >
      <div
        className="flex max-h-[calc(100dvh-2.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-surface shadow-xl sm:max-h-[92dvh] sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line p-4">
          <h2 className="text-lg font-bold text-ink">
            {mode === 'broadcast' ? 'Pratinjau Pesan Broadcast' : 'Pratinjau Pesan Pengingat'}
          </h2>
          <button
            type="button"
            aria-label="Tutup pratinjau"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-surface-container-high"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {mode === 'single' && (
            <>
              <span className="mb-2 block text-sm font-semibold text-ink">Nada pesan</span>
              <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
                {[
                  { value: 'formal', label: 'Formal' },
                  { value: 'friendly', label: 'Ramah' },
                  { value: 'firm', label: 'Tegas' },
                ].map((item) => (
                  <Button
                    key={item.value}
                    variant={tone === item.value ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setTone(item.value)}
                    className="whitespace-nowrap"
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
              <label className="mb-4 block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">
                  Catatan khusus (opsional)
                </span>
                <textarea
                  value={customMessage}
                  onChange={(event) => setCustomMessage(event.target.value)}
                  rows={2}
                  placeholder="Contoh: Mohon dibayar sebelum Jumat."
                  className="w-full resize-none rounded-control border border-line bg-surface-container-low p-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </label>
            </>
          )}

          <Card padding="none" className="overflow-hidden rounded-xl border border-line/50">
            <div className="flex items-center justify-between border-b border-line bg-surface-container-low p-4">
              <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Smartphone className="h-4 w-4 text-primary-600" aria-hidden="true" />
                Pratinjau WhatsApp
              </span>
              <span className="text-xs text-muted">{message.length} karakter</span>
            </div>
            <div className="max-h-[400px] min-h-[180px] overflow-y-auto whitespace-pre-wrap p-4 text-sm leading-relaxed text-ink">
              {message}
            </div>
          </Card>

          {mode === 'broadcast' && (
            <p className="mt-3 rounded-control bg-primary-50 px-3 py-2 text-xs leading-5 text-primary-700">
              Pesan broadcast tidak memuat nama dan nominal tunggakan per penghuni,
              jadi aman ditempel ke grup. Rincian per orang kirim lewat pengingat pribadi.
            </p>
          )}
          {copyError && (
            <p role="alert" className="mt-3 rounded-control bg-status-late-bg px-3 py-2 text-sm text-status-late">
              {copyError}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-line bg-surface-container-low p-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={copyToClipboard} icon={<Copy className="h-4 w-4" aria-hidden="true" />}>
            {copied ? 'Tersalin' : 'Salin Pesan'}
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              onSend?.(message);
              onClose?.();
            }}
            icon={<Send className="h-4 w-4" aria-hidden="true" />}
          >
            {mode === 'broadcast' ? 'Salin untuk Broadcast' : 'Kirim via WhatsApp'}
          </Button>
        </div>
      </div>
    </div>
  );
}
