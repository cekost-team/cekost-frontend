export function showToast(message) {
  window.dispatchEvent(new CustomEvent('cekost-toast', { detail: message }))
}
