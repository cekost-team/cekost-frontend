import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Clock, Eye, ShieldAlert, XCircle } from 'lucide-react'
import {
  getPaymentProof,
  getPendingPaymentProofs,
  reviewPaymentProof,
} from '../api/invoices'
import Button from './Button'
import Card from './Card'
import { formatDate, formatRupiah } from '../utils/format'

export default function PaymentProofReviewPanel() {
  const [proofs, setProofs] = useState([])
  const [proofImages, setProofImages] = useState({})
  const [proofLoadingId, setProofLoadingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState('')
  const [rejectionProof, setRejectionProof] = useState(null)
  const [approvalProof, setApprovalProof] = useState(null)
  const [rejectionNote, setRejectionNote] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const proofImagesRef = useRef(proofImages)

  useEffect(() => {
    proofImagesRef.current = proofImages
  }, [proofImages])

  useEffect(() => () => {
    Object.values(proofImagesRef.current).forEach((image) => {
      if (image?.startsWith('blob:')) URL.revokeObjectURL(image)
    })
  }, [])

  const loadProofs = useCallback(async () => {
    try {
      const response = await getPendingPaymentProofs()
      setProofs(Array.isArray(response?.data) ? response.data : [])
      setError('')
    } catch (loadError) {
      setError(loadError?.message || 'Bukti pembayaran gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const initialLoad = setTimeout(loadProofs, 0)
    const interval = setInterval(loadProofs, 15000)
    window.addEventListener('cekost:payment-proof-submitted', loadProofs)
    return () => {
      clearTimeout(initialLoad)
      clearInterval(interval)
      window.removeEventListener('cekost:payment-proof-submitted', loadProofs)
    }
  }, [loadProofs])

  // Muat gambar bukti otomatis agar langsung tampil tanpa perlu klik.
  useEffect(() => {
    let cancelled = false

    async function prefetchImages() {
      for (const proof of proofs) {
        if (cancelled) return
        if (proofImagesRef.current[proof.id]) continue
        try {
          const response = await getPaymentProof(proof.id)
          const data = response?.data?.proofData
          if (cancelled || !data) continue
          setProofImages((current) =>
            current[proof.id] ? current : { ...current, [proof.id]: data }
          )
        } catch {
          // Biarkan tombol "Lihat bukti" sebagai fallback manual.
        }
      }
    }

    if (proofs.length > 0) prefetchImages()
    return () => {
      cancelled = true
    }
  }, [proofs])

  const handleReview = async (proof, decision) => {
    const note = String(rejectionNote || '').trim()
    if (decision === 'approve' && approvalProof?.id !== proof.id) {
      setApprovalProof(proof)
      return
    }
    if (decision === 'reject' && note.length < 3) {
      setError('Masukkan alasan penolakan minimal 3 karakter.')
      return
    }

    setProcessingId(proof.id)
    setError('')
    setMessage('')
    try {
      await reviewPaymentProof(proof.id, decision, note)
      const currentImage = proofImages[proof.id]
      if (currentImage?.startsWith('blob:')) URL.revokeObjectURL(currentImage)
      setProofImages((current) => {
        const next = { ...current }
        delete next[proof.id]
        return next
      })
      setMessage(
        decision === 'approve'
          ? 'Pembayaran disetujui. Notifikasi pembayaran telah diperbarui.'
          : 'Bukti ditolak. Penghuni dapat melihat alasan dan mengirim ulang.'
      )
      setRejectionProof(null)
      setApprovalProof(null)
      setRejectionNote('')
      await loadProofs()
    } catch (reviewError) {
      setError(reviewError?.message || 'Verifikasi pembayaran gagal.')
    } finally {
      setProcessingId('')
    }
  }

  const handleViewProof = async (proofId) => {
    setProofLoadingId(proofId)
    setError('')
    try {
      const response = await getPaymentProof(proofId)
      setProofImages((current) => ({
        ...current,
        [proofId]: response?.data?.proofData,
      }))
    } catch (loadError) {
      setError(loadError?.message || 'Gambar bukti gagal dibuka.')
    } finally {
      setProofLoadingId('')
    }
  }

  return (
    <>
    <Card className="space-y-4 border border-status-partial/20 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-status-partial-bg text-status-partial">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">
              Verifikasi bukti pembayaran
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {proofs.length} bukti menunggu pemeriksaan
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-status-partial-bg px-2.5 py-1 text-[11px] font-semibold text-status-partial">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {proofs.length} menunggu
        </span>
      </div>

      <div className="flex items-start gap-2 rounded-lg bg-status-partial-bg/60 p-3 text-xs leading-relaxed text-ink">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-status-partial" aria-hidden="true" />
        <p>
          Periksa mutasi pada aplikasi DANA/bank Anda. Gambar bukti saja tidak
          membuktikan dana telah diterima. Notifikasi dan status lunas hanya
          dibuat setelah Anda menyetujui transaksi.
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-status-late">{error}</p>}
      {message && <p role="status" className="text-sm font-medium text-status-paid">{message}</p>}

      {loading ? (
        <p className="py-4 text-center text-sm text-muted">Memuat bukti pembayaran…</p>
      ) : proofs.length === 0 ? (
        <div className="rounded-xl bg-surface-container-low py-7 text-center">
          <CheckCircle2 className="mx-auto h-7 w-7 text-status-paid" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-ink">Tidak ada bukti menunggu</p>
          <p className="mt-1 text-xs text-muted">Bukti baru akan muncul di sini untuk diverifikasi.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {proofs.map((proof) => (
            <article
              key={proof.id}
              className="grid gap-4 rounded-xl border border-line p-4 lg:grid-cols-[minmax(0,1fr)_220px]"
            >
              <div className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-ink">{proof.tenantName}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Kamar {proof.roomNumber} • Tagihan {proof.period}
                    </p>
                  </div>
                  <span className="rounded-full bg-status-partial-bg px-2.5 py-1 text-[11px] font-semibold text-status-partial">
                    Menunggu verifikasi
                  </span>
                </div>
                <div>
                  {proof.systemValidationStatus === 'MATCHED' ? (
                    <span className="inline-flex rounded-full bg-status-paid-bg px-2.5 py-1 text-[11px] font-semibold text-status-paid">
                      Sistem: Nominal &amp; status berhasil cocok
                    </span>
                  ) : proof.systemValidationStatus === 'MISMATCH_AMOUNT' ? (
                    <span className="inline-flex rounded-full bg-status-late-bg px-2.5 py-1 text-[11px] font-semibold text-status-late">
                      Sistem: Nominal tidak cocok
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full bg-surface-container-low px-2.5 py-1 text-[11px] font-semibold text-muted">
                      Sistem: Perlu cek manual
                    </span>
                  )}
                  {proof.extractedData?.detectedAmount && (
                    <p className="mt-1 text-xs text-muted">
                      Nominal terbaca OCR: {formatRupiah(proof.extractedData.detectedAmount)}
                      {' · '}Status sukses: {proof.extractedData.isStatusSuccess ? 'terdeteksi' : 'tidak terdeteksi'}
                    </p>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-muted">Nominal diklaim</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{formatRupiah(proof.amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Sisa tagihan</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {formatRupiah(Math.max(0, (proof.invoiceAmount || 0) - (proof.paidAmount || 0)))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Metode</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{proof.method}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Tanggal bayar</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{formatDate(proof.date, 'long')}</dd>
                  </div>
                </dl>
                {proof.tenantPhone && (
                  <p className="text-xs text-muted">Kontak penghuni: {proof.tenantPhone}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    loading={processingId === proof.id}
                    disabled={Boolean(processingId)}
                    onClick={() => handleReview(proof, 'approve')}
                    icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                    className="bg-status-paid hover:bg-status-paid/90"
                  >
                    Setujui pembayaran
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={Boolean(processingId)}
                    onClick={() => {
                      setRejectionProof(proof)
                      setRejectionNote('')
                      setError('')
                    }}
                    icon={<XCircle className="h-4 w-4" aria-hidden="true" />}
                  >
                    Tolak bukti
                  </Button>
                </div>
              </div>
              {proofImages[proof.id] ? (
                <a
                  href={proofImages[proof.id]}
                  target="_blank"
                  rel="noreferrer"
                  className="block self-start rounded-lg border border-line bg-white cekost-keep-white p-2"
                  aria-label={`Buka bukti pembayaran dari ${proof.tenantName}`}
                >
                  <img
                    src={proofImages[proof.id]}
                    alt={`Bukti pembayaran ${proof.tenantName}`}
                    className="max-h-72 w-full rounded object-contain lg:w-[204px]"
                  />
                </a>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  loading={proofLoadingId === proof.id}
                  disabled={Boolean(proofLoadingId)}
                  onClick={() => handleViewProof(proof.id)}
                  icon={<Eye className="h-4 w-4" aria-hidden="true" />}
                  className="self-start"
                >
                  Lihat bukti
                </Button>
              )}
            </article>
          ))}
        </div>
      )}
    </Card>
    {approvalProof && (
      <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
        <div role="dialog" aria-modal="true" aria-labelledby="approve-proof-title" className="w-full max-w-md space-y-4 rounded-2xl bg-surface p-5 shadow-xl">
          <div>
            <h2 id="approve-proof-title" className="text-lg font-bold text-ink">Setujui pembayaran?</h2>
            <p className="mt-1 text-sm text-muted">
              Pastikan transaksi terlihat pada mutasi DANA/bank dan nominalnya sesuai sebelum menyetujui.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setApprovalProof(null)}>Batal</Button>
            <Button type="button" variant="primary" loading={processingId === approvalProof.id} disabled={Boolean(processingId)} onClick={() => handleReview(approvalProof, 'approve')}>
              Setujui pembayaran
            </Button>
          </div>
        </div>
      </div>
    )}
    {rejectionProof && (
      <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
        <form
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-proof-title"
          onSubmit={(event) => {
            event.preventDefault()
            handleReview(rejectionProof, 'reject')
          }}
          className="w-full max-w-md space-y-4 rounded-2xl bg-surface p-5 shadow-xl"
        >
          <div>
            <h2 id="reject-proof-title" className="text-lg font-bold text-ink">Tolak bukti pembayaran</h2>
            <p className="mt-1 text-sm text-muted">
              Beri alasan yang jelas agar penghuni tahu apa yang perlu diperbaiki.
            </p>
          </div>
          <label className="block text-sm font-medium text-ink">
            <span className="mb-1.5 block">Alasan penolakan</span>
            <textarea
              autoFocus
              required
              minLength={3}
              maxLength={300}
              value={rejectionNote}
              onChange={(event) => setRejectionNote(event.target.value)}
              placeholder="Contoh: Nominal tidak sesuai dengan mutasi rekening"
              className="min-h-24 w-full rounded-lg border border-line p-3 text-sm font-normal outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
            />
          </label>
          {error && <p role="alert" className="text-sm text-status-late">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRejectionProof(null)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={processingId === rejectionProof.id}
              disabled={Boolean(processingId) || rejectionNote.trim().length < 3}
              icon={<XCircle className="h-4 w-4" aria-hidden="true" />}
            >
              Tolak bukti
            </Button>
          </div>
        </form>
      </div>
    )}
    </>
  )
}
