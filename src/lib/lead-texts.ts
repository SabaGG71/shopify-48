import type { Application } from "@/lib/types"
import { displayHost } from "@/lib/url"

/**
 * Every text that goes to a lead, in Kent's words. Kent approved these on Dec 2 2026.
 * Change wording here only with his OK. Nothing in this file sends anything: the "Text them"
 * button in Kent's alerts opens one of these on his own phone, and the automatic texts
 * (lib/lead-sms.ts) stay off until Twilio is set up and LEAD_TEXTS_ON is true.
 */

const firstName = (app: Pick<Application, "name">) => (app.name ?? "").trim().split(/\s+/)[0] || "there"
const store = (app: Pick<Application, "store_url">) => displayHost(app.store_url) || "your store"

export const LEAD_TEXTS = {
  /** They gave their phone number and can carry on. Kent sends it from the alert. */
  startedLead: (app: Application) =>
    `Hey ${firstName(app)}, Kent here from LocalEyes. Saw you started on the rebuild for ${store(app)}. Want me to take a look? Takes me 2 min.`,

  /** Shopify store under 5K a month: no free homepage, but Kent would still rebuild it at full price. */
  underFiveK: (app: Application) =>
    `Hey ${firstName(app)}, Kent here. The free homepage is for stores at $5K/mo and up, but I'd still love to rebuild ${store(app)}. Want me to send you what that looks like?`,

  /**
   * Automatic, after a no-show. NOT YET APPROVED by Kent: written before Dec 2 2026. Only
   * sends once the lead texts are switched on, so get his OK on it before then.
   */
  noShowRebook: (app: Pick<Application, "name">, link: string) =>
    `Hi ${firstName(app)}, sorry we missed you today. Your new homepage is ready to show you. Pick a new time here: ${link} Kent, LocalEyes`,

  /** Automatic, the day before their call. */
  callReminder: (app: Pick<Application, "name">, time: string) =>
    `Hey ${firstName(app)}! Working on your homepage now, it's looking good. Still good for ${time} tomorrow?`,
} as const

/**
 * The text Kent would send this lead right now, or null when there is nothing to offer them
 * (a store that is not on Shopify).
 */
export function textForLead(app: Application): string | null {
  if (app.outcome === "not_fit") return app.qualify_reason === "revenue_under_5k" && app.is_shopify !== false ? LEAD_TEXTS.underFiveK(app) : null
  return LEAD_TEXTS.startedLead(app)
}

/**
 * A link that opens a ready-to-send message to this number on Kent's own phone:
 * WhatsApp when the lead asked for it, otherwise the Messages app (iMessage or SMS).
 */
export function textLink(e164: string | null | undefined, channel: string | null | undefined, body: string) {
  if (!e164) return ""
  const text = encodeURIComponent(body)
  if (channel === "whatsapp") return `https://wa.me/${e164.replace(/\D/g, "")}?text=${text}`
  // "?&body=" is read by both iPhone (wants "&body") and Android (wants "?body").
  return `sms:${e164}?&body=${text}`
}
