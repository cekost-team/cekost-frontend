// Fasilitas kamar tersimpan sebagai objek { name, extraPrice, isCustom }
// dari backend, tetapi data lama/dummy bisa berupa string biasa.
export function facilityName(facility) {
  if (typeof facility === 'string') return facility.trim()
  return typeof facility?.name === 'string' ? facility.name.trim() : ''
}

export function resolveRoomFacilities(tenant, tenantSummary) {
  if (Array.isArray(tenant?.fasilitas)) return tenant.fasilitas
  if (Array.isArray(tenantSummary?.room?.facilities)) {
    return tenantSummary.room.facilities
  }
  return []
}

export function resolveRoomUtility(tenant, tenantSummary) {
  return tenant?.utilitas || tenantSummary?.room?.utilitas || ''
}

export function findFacility(facilities, pattern) {
  return (Array.isArray(facilities) ? facilities : []).find((facility) =>
    pattern.test(facilityName(facility)),
  )
}

export function findWifiFacility(facilities) {
  return findFacility(facilities, /wi[\s-]?fi|internet/i)
}

// SSID mengikuti nama kos yang didaftarkan pemilik, bukan nama contoh.
// Contoh: "Kos Contoh Sejahtera" lantai 1 -> "KosContohSejahtera_Lt1".
// Nama kos kosong berarti SSID tidak diketahui, jadi jangan mengarang nama.
export function buildWifiSsid(propertyName, floorNumber) {
  const words = String(propertyName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((word) =>
      word === word.toUpperCase() || word === word.toLowerCase()
        ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
        : word,
    )

  if (!words.length) return ''
  const base = words.join('').slice(0, 24)
  const floor = Number(floorNumber) || 1
  return `${base}_Lt${floor}`
}
