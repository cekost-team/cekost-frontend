import jsQR from 'jsqr'

const MAX_SOURCE_SIZE = 10 * 1024 * 1024
const MAX_CROPPED_SIZE = 500 * 1024
const MAX_OUTPUT_DIMENSION = 1200
const MIN_OUTPUT_DIMENSION = 384
const MAX_SCAN_DIMENSION = 1600

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Hasil potongan QR tidak dapat dibuat.'))
    }, 'image/png')
  })
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Hasil potongan QR tidak dapat dibaca.'))
    }
    reader.onerror = () => reject(new Error('Hasil potongan QR tidak dapat dibaca.'))
    reader.readAsDataURL(blob)
  })
}

export async function cropQrImage(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('QR harus berupa gambar PNG, JPG, atau WEBP.')
  }
  if (file.size > MAX_SOURCE_SIZE) {
    throw new Error('Ukuran gambar sumber maksimal 10 MB.')
  }

  let image
  try {
    image = await createImageBitmap(file)
  } catch {
    throw new Error('Gambar QR tidak dapat dibuka.')
  }

  try {
    if (image.width * image.height > 50_000_000) {
      throw new Error('Resolusi gambar terlalu besar untuk diproses.')
    }

    const scanScale = Math.min(1, MAX_SCAN_DIMENSION / Math.max(image.width, image.height))
    const scanCanvas = document.createElement('canvas')
    scanCanvas.width = Math.max(1, Math.round(image.width * scanScale))
    scanCanvas.height = Math.max(1, Math.round(image.height * scanScale))
    const scanContext = scanCanvas.getContext('2d', { willReadFrequently: true })
    if (!scanContext) throw new Error('Gambar QR tidak dapat diproses.')

    scanContext.drawImage(image, 0, 0, scanCanvas.width, scanCanvas.height)
    const pixels = scanContext.getImageData(0, 0, scanCanvas.width, scanCanvas.height)
    const detectedQr = jsQR(pixels.data, scanCanvas.width, scanCanvas.height, {
      inversionAttempts: 'attemptBoth',
    })
    if (!detectedQr) {
      throw new Error('QR tidak ditemukan. Unggah gambar yang menampilkan QR dengan jelas.')
    }

    const scaleX = image.width / scanCanvas.width
    const scaleY = image.height / scanCanvas.height
    const corners = [
      detectedQr.location.topLeftCorner,
      detectedQr.location.topRightCorner,
      detectedQr.location.bottomRightCorner,
      detectedQr.location.bottomLeftCorner,
    ]
    const left = Math.min(...corners.map((point) => point.x * scaleX))
    const right = Math.max(...corners.map((point) => point.x * scaleX))
    const top = Math.min(...corners.map((point) => point.y * scaleY))
    const bottom = Math.max(...corners.map((point) => point.y * scaleY))
    const qrWidth = right - left
    const qrHeight = bottom - top

    let outputDimension = Math.min(
      MAX_OUTPUT_DIMENSION,
      Math.max(MIN_OUTPUT_DIMENSION, Math.round(Math.max(qrWidth, qrHeight) * 1.12))
    )
    let croppedBlob
    while (outputDimension >= MIN_OUTPUT_DIMENSION) {
      const outputCanvas = document.createElement('canvas')
      outputCanvas.width = outputDimension
      outputCanvas.height = outputDimension
      const outputContext = outputCanvas.getContext('2d')
      if (!outputContext) throw new Error('Hasil potongan QR tidak dapat dibuat.')

      outputContext.fillStyle = '#fff'
      outputContext.fillRect(0, 0, outputDimension, outputDimension)
      const padding = outputDimension * 0.06
      const contentDimension = outputDimension - padding * 2
      const contentScale = Math.min(contentDimension / qrWidth, contentDimension / qrHeight)
      const contentWidth = qrWidth * contentScale
      const contentHeight = qrHeight * contentScale
      outputContext.drawImage(
        image,
        left,
        top,
        qrWidth,
        qrHeight,
        (outputDimension - contentWidth) / 2,
        (outputDimension - contentHeight) / 2,
        contentWidth,
        contentHeight
      )
      croppedBlob = await canvasToBlob(outputCanvas)
      if (croppedBlob.size <= MAX_CROPPED_SIZE) break
      outputDimension = Math.floor(outputDimension * 0.85)
    }

    if (!croppedBlob || croppedBlob.size > MAX_CROPPED_SIZE) {
      throw new Error('Potongan QR melebihi 500 KB. Coba unggah gambar QR yang lebih sederhana.')
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'qr-pembayaran'
    return {
      name: `${baseName}-qr.png`,
      imageData: await blobToDataUrl(croppedBlob),
    }
  } finally {
    image.close()
  }
}
