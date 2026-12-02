import "server-only"
import { sendSms } from "@/lib/notify"

/**
 * Automatic texts to leads. OFF until both are true:
 * 1. Twilio is set up with a number registered for business texting (A2P 10DLC). US carriers
 *    block texts from unregistered numbers, and approval takes about a week.
 * 2. LEAD_TEXTS_ON=true is set in Vercel.
 * Texts to Kent himself (alerts) do not go through here and are not affected by the switch.
 * Wording lives in lib/lead-texts.ts and needs Kent's OK before it changes.
 */
export function leadTextsOn() {
  return (
    process.env.LEAD_TEXTS_ON === "true" &&
    Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER)
  )
}

/** "off" while switched off, otherwise the Twilio result ("sent" or an error). Never throws. */
export async function sendLeadText(to: string | null | undefined, body: string): Promise<string> {
  if (!leadTextsOn()) return "off"
  if (!to) return "no number"
  try {
    return await sendSms(to, body)
  } catch (err) {
    return `error: ${err instanceof Error ? err.message : String(err)}`
  }
}
