import "server-only";
import { tryGetRepo } from "@/lib/db/repo";

export type AlertKind =
  | "lead_started"
  | "lead_screened_out"
  | "qualified_application"
  | "review_application"
  | "call_booked"
  | "call_canceled"
  | "no_show"
  | "payment_cleared"
  | "access_code"
  | "intake_submitted"
  | "clock_started"
  | "save_failed"
  | "config_missing";

type Delivery = { sms?: string; email?: string };

const siteUrl = () => (process.env.SITE_URL || "").replace(/\/$/, "");

export async function sendSms(to: string, body: string): Promise<string> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) return "not configured";
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        To: to,
        From: from,
        Body: body.slice(0, 1500),
      }),
      cache: "no-store",
    },
  );
  if (!res.ok)
    return `failed ${res.status}: ${(await res.text()).slice(0, 200)}`;
  return "sent";
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return "not configured";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [opts.to],
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
      reply_to: opts.replyTo || process.env.EMAIL_REPLY_TO || undefined,
    }),
    cache: "no-store",
  });
  if (!res.ok)
    return `failed ${res.status}: ${(await res.text()).slice(0, 200)}`;
  return "sent";
}

/**
 * Text and/or email Kent. Every alert is also written to the alerts table, so
 * nothing is lost if a channel is down. Never throws.
 */
const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * The alert as a readable email: the headline, the lead's details as a table, a button to
 * admin, and (when textUrl is set) a "Text them" button that opens a ready text on Kent's phone.
 */
function alertEmail(
  message: string,
  adminUrl: string,
  details: [string, string][],
  textUrl = "",
) {
  const headline = message.split(/\. |\n/)[0].replace(/\.$/, "");
  const rest = message.slice(headline.length).replace(/^[.\s]+/, "");
  const rows = details.filter(([, v]) => v && v.trim());
  const text = [
    headline,
    rest,
    "",
    ...rows.map(([k, v]) => `${k}: ${v.replace(/\n/g, ", ")}`),
    "",
    textUrl ? `Text them: ${textUrl}` : "",
    adminUrl ? `Open in admin: ${adminUrl}` : "",
  ]
    .filter((l, i, a) => l || (i > 0 && a[i - 1]))
    .join("\n");
  const cell =
    "padding:7px 0;border-bottom:1px solid #e6eaf5;font-size:14px;line-height:1.45;vertical-align:top";
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#0e1b33;max-width:560px">
<p style="font-size:18px;font-weight:700;margin:0 0 6px">${esc(headline)}</p>
${rest && !rows.length ? `<p style="font-size:14px;line-height:1.5;color:#44506a;margin:0 0 14px">${esc(rest)}</p>` : ""}
${
  rows.length
    ? `<table style="border-collapse:collapse;width:100%;margin:10px 0 18px">${rows
        .map(
          ([k, v]) =>
            `<tr><td style="${cell};color:#6b7690;width:170px;padding-right:14px">${esc(k)}</td><td style="${cell}">${esc(v).replace(/\n/g, "<br>")}</td></tr>`,
        )
        .join("")}</table>`
    : ""
}
${textUrl ? `<p style="margin:0 0 10px"><a href="${esc(textUrl)}" style="display:inline-block;background:#0e1b33;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:10px 18px;border-radius:9px">Text them</a></p>` : ""}
${adminUrl ? `<p style="margin:0"><a href="${esc(adminUrl)}" style="display:inline-block;background:#1a37ff;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:10px 18px;border-radius:9px">Open in admin</a></p>` : ""}
</div>`;
  return { subject: `48hr Rebuild: ${headline}`.slice(0, 120), text, html };
}

export async function notifyKent(
  kind: AlertKind,
  message: string,
  context: Record<string, unknown> = {},
  details: [string, string][] = [],
) {
  const delivered: Delivery = {};
  const link = context.adminPath ? `\n${siteUrl()}${context.adminPath}` : "";
  // context.textPath: an admin page that opens a ready text to the lead on Kent's phone.
  const textUrl =
    typeof context.textPath === "string" && context.textPath
      ? `${siteUrl()}${context.textPath}`
      : "";
  const sms = `LE 48hr: ${message}${textUrl ? `\nText them: ${textUrl}` : link}`;

  try {
    if (process.env.KENT_ALERT_PHONE)
      delivered.sms = await sendSms(process.env.KENT_ALERT_PHONE, sms);
  } catch (err) {
    delivered.sms = `error: ${err instanceof Error ? err.message : String(err)}`;
  }
  try {
    if (process.env.KENT_ALERT_EMAIL) {
      const adminUrl = context.adminPath
        ? `${siteUrl()}${context.adminPath}`
        : "";
      delivered.email = await sendEmail({
        to: process.env.KENT_ALERT_EMAIL,
        ...alertEmail(message, adminUrl, details, textUrl),
      });
    }
  } catch (err) {
    delivered.email = `error: ${err instanceof Error ? err.message : String(err)}`;
  }

  const anySent = Object.values(delivered).includes("sent");
  if (!anySent)
    console.error(`[alert:${kind}] NOT DELIVERED to Kent`, message, delivered);
  else console.info(`[alert:${kind}]`, message);

  try {
    const repo = await tryGetRepo();
    await repo?.insertAlert({
      kind,
      message,
      context,
      delivered: delivered as Record<string, unknown>,
    });
  } catch (err) {
    console.error("[alert] could not log alert", err);
  }
  return { delivered, anySent };
}

/** Use in every catch around a save: log, alert Kent, and hand back a message for the visitor. */
export async function reportSaveFailure(
  where: string,
  err: unknown,
  context: Record<string, unknown> = {},
) {
  const detail = err instanceof Error ? err.message : String(err);
  console.error(`[save failed] ${where}`, err);
  await notifyKent(
    "save_failed",
    `Save failed: ${where}. ${detail}`.slice(0, 300),
    context,
  );
}
