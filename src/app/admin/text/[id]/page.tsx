import type { Metadata } from "next"
import { Suspense } from "react"
import { LoginForm } from "@/components/admin/admin-client"
import { OpenText } from "@/components/admin/open-text"
import { isAdmin } from "@/lib/admin-auth"
import { getRepo } from "@/lib/db/repo"
import { textForLead, textLink } from "@/lib/lead-texts"
import { formatPhoneForDisplay } from "@/lib/url"

export const metadata: Metadata = { title: "Text lead | 48 Hour Rebuild", robots: { index: false, follow: false } }

/**
 * The "Text them" button in Kent's alert emails lands here. Mail apps often strip sms: links,
 * so the email links to this page instead, and this page opens the ready text in Messages
 * (or WhatsApp) on Kent's phone. Admin only, since it shows the lead's number.
 */
async function TextLead({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return <LoginForm />
  const { id } = await params
  const app = await (await getRepo()).getApplication(id).catch(() => null)
  const body = app ? textForLead(app) : null
  const href = app && body ? textLink(app.phone, app.phone_channel, body) : ""
  if (!app || !href) return <p className="text-[15px] text-[#5b6075]">No text to send for this lead.</p>
  return (
    <OpenText
      href={href}
      name={app.name ?? ""}
      phone={formatPhoneForDisplay(app.phone)}
      via={app.phone_channel === "whatsapp" ? "WhatsApp" : "Messages"}
      body={body!}
    />
  )
}

export default function TextLeadPage(props: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto max-w-md px-5 py-10 font-sans text-[#14161f]">
      <Suspense fallback={null}>
        <TextLead params={props.params} />
      </Suspense>
    </main>
  )
}
