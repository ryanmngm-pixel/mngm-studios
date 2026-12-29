import process from "node:process";

// Emails the Guatemala Children's Project when a form comes in on their site. Their database calls this with
// a one-time alert id (gcp/supabase/migrations/20261229000000_form_alerts.sql); any other id sends nothing.
const CLAIM_URL = "https://pgycukugxdkdhgehzgss.supabase.co/rest/v1/rpc/gcp_claim_alert";
const PUBLIC_KEY = "sb_publishable_WNxtFx_rNgLwrfjy_U31gw_Ea75uI8P"; // the key every visitor's browser gets
const STUDIO = "https://guatemalachildrensproject.org/dev";
const KINDS = {
  registration: { subject: "New trip registration", line: "Someone just registered for a service trip.", where: "Registrations" },
  message: { subject: "New message from the website", line: "Someone just sent a message from the website.", where: "Messages" },
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const id = req.body?.id;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return res.status(400).json({ error: "Invalid alert." });
  if (!process.env.RESEND_API_KEY || !process.env.GCP_ALERT_TO) {
    console.error("gcp-alert: RESEND_API_KEY or GCP_ALERT_TO is missing");
    return res.status(500).json({ error: "Alerts are not configured." });
  }

  const claim = await fetch(CLAIM_URL, {
    method: "POST",
    headers: { apikey: PUBLIC_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ p_id: id }),
  });
  const kind = claim.ok ? KINDS[await claim.json()] : null;
  if (!kind) return res.status(404).json({ error: "No such alert." });

  const text = `${kind.line}\n\nSign in to see it: ${STUDIO}\nThen open ${kind.where}.\n\nFor privacy, their details are only shown there.`;
  const html = `<div style="max-width:520px;margin:0 auto;padding:32px 20px;font-family:Arial,Helvetica,sans-serif;color:#153d35;">
  <p style="margin:0 0 24px;font-weight:bold;">Guatemala Children’s Project</p>
  <h1 style="margin:0 0 12px;font-size:26px;line-height:1.2;">${kind.subject}</h1>
  <p style="margin:0 0 24px;font-size:16px;line-height:1.5;">${kind.line} Sign in and open <b>${kind.where}</b> to see it.</p>
  <a href="${STUDIO}" style="display:inline-block;padding:14px 24px;border-radius:24px;background:#153d35;color:#ffffff;font-weight:bold;text-decoration:none;">Open the Studio</a>
  <p style="margin:28px 0 0;font-size:13px;line-height:1.5;color:#5b6f69;">For privacy, their details are only shown there.</p>
</div>`;

  // The alert is already claimed, so a hiccup is retried here; the key stops a retry from sending twice
  for (let attempt = 0; attempt < 3; attempt++) {
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": id },
      body: JSON.stringify({
        from: "Guatemala Children's Project <alerts@mngmstudios.com>",
        to: [process.env.GCP_ALERT_TO],
        subject: kind.subject,
        html,
        text,
      }),
    }).catch((error) => ({ ok: false, status: error.message }));
    if (sent.ok) return res.json({ sent: true });
    console.error("gcp-alert: email failed", sent.status);
  }
  return res.status(502).json({ error: "The email could not be sent." });
}
