import process from "node:process";

// Shared by the emails sent for the Guatemala Children's Project site. Its database calls api/gcp-*.js with a
// one-time random id; claiming that id returns what to send, once. Any other id returns null.
export const SUPABASE = "https://pgycukugxdkdhgehzgss.supabase.co";
const PUBLIC_KEY = "sb_publishable_WNxtFx_rNgLwrfjy_U31gw_Ea75uI8P"; // the key every visitor's browser gets

export async function claim(fn, id) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const res = await fetch(`${SUPABASE}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: PUBLIC_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ p_id: id }),
  });
  return res.ok ? res.json() : null;
}

// The id is already claimed, so a hiccup is retried here; the key stops a retry from sending twice
export async function send(id, { to, subject, line, button, link, note }) {
  const html = `<div style="max-width:520px;margin:0 auto;padding:32px 20px;font-family:Arial,Helvetica,sans-serif;color:#153d35;">
  <p style="margin:0 0 24px;font-weight:bold;">Guatemala Children’s Project</p>
  <h1 style="margin:0 0 12px;font-size:26px;line-height:1.2;">${subject}</h1>
  <p style="margin:0 0 24px;font-size:16px;line-height:1.5;">${line}</p>
  <a href="${link.replaceAll("&", "&amp;")}" style="display:inline-block;padding:14px 24px;border-radius:24px;background:#153d35;color:#ffffff;font-weight:bold;text-decoration:none;">${button}</a>
  <p style="margin:28px 0 0;font-size:13px;line-height:1.5;color:#5b6f69;">${note}</p>
</div>`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": id },
      body: JSON.stringify({
        from: "Guatemala Children's Project <alerts@mngmstudios.com>",
        to: [to],
        subject,
        html,
        text: `${line}\n\n${button}: ${link}\n\n${note}`,
      }),
    }).catch((error) => ({ ok: false, status: error.message }));
    if (sent.ok) return true;
    console.error("gcp email failed", sent.status);
  }
  return false;
}
