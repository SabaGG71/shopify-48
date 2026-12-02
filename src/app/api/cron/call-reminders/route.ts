import { getRepo } from "@/lib/db/repo"
import { leadTextsOn, sendLeadText } from "@/lib/lead-sms"
import { LEAD_TEXTS } from "@/lib/lead-texts"

/**
 * Vercel Cron, hourly (vercel.json). Texts each booked lead once, the day before their call:
 * calls starting 20 to 28 hours from now. Does nothing while lead texts are switched off
 * (see lib/lead-sms.ts). Skips leads who asked for WhatsApp, since Twilio sends plain SMS.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 })
  }
  if (!leadTextsOn()) return Response.json({ ok: true, skipped: "lead texts are off" })

  const repo = await getRepo()
  const now = Date.now()
  const jobs = await repo.listHomepageJobs(200)
  const due = jobs.filter((j) => {
    if (j.status !== "booked" || !j.call_time || !j.phone || j.phone_channel === "whatsapp") return false
    if (j.booking?.reminder_sent_at || j.booking?.canceled_at) return false
    const hours = (Date.parse(j.call_time) - now) / 3_600_000
    return hours >= 20 && hours <= 28
  })

  const results: { id: string; status: string }[] = []
  for (const job of due) {
    const time = new Date(job.call_time!).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }) + " ET"
    const status = await sendLeadText(job.phone, LEAD_TEXTS.callReminder(job, time))
    if (status === "sent") {
      await repo.updateHomepageJob(job.id, {
        booking: { ...(job.booking ?? { provider: "calendly", verified: false }), reminder_sent_at: new Date().toISOString() },
      })
    }
    results.push({ id: job.id, status })
  }
  return Response.json({ ok: true, results })
}
