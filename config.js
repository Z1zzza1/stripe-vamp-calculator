/**
 * Optional Zero-Backend Email Form Webhook Configuration
 *
 * Out of the box (when WAITLIST_WEBHOOK_URL is ""), the waitlist form works immediately
 * using 1-Click GitHub Founding Spot Reservation (notifies Z1zzza1 automatically via GitHub).
 *
 * To ALSO silently collect direct email addresses into your inbox or Google Sheet for $0:
 * 1. Grab a free form endpoint at https://formspree.io or https://web3forms.com (takes 30s)
 * 2. Paste the endpoint URL below (e.g. "https://formspree.io/f/xxxxxxxx") and git push!
 */
export const LEAD_CONFIG = {
  WAITLIST_WEBHOOK_URL: '',
  GITHUB_REPO: 'Z1zzza1/stripe-vamp-calculator',
  FOUNDING_PRICE_USD: 19,
  STANDARD_PRICE_USD: 29,
};
