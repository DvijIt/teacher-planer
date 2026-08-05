export default defineNuxtPlugin(() => {
  if (typeof window !== 'undefined' && !(window as any).Wayforpay) {
    const script = document.createElement('script')
    script.src = 'https://secure.wayforpay.com/server/pay-widget.js'
    script.async = true
    document.head.appendChild(script)
  }
})
