import process from "node:process";
import { claim, send } from "../lib/gcp-email.js";

// Tells the Guatemala Children's Project team when a form comes in on their site
// (gcp/supabase/migrations/20261229000000_form_alerts.sql).
const KINDS = {
  registration: { subject: "New trip registration", line: "Someone just registered for a service trip. Sign in and open Registrations to see it." },
  message: { subject: "New message from the website", line: "Someone just sent a message from the website. Sign in and open Messages to see it." },
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!process.env.RESEND_API_KEY || !process.env.GCP_ALERT_TO) {
    console.error("gcp-alert: RESEND_API_KEY or GCP_ALERT_TO is missing");
    return res.status(500).json({ error: "Alerts are not configured." });
  }
  const id = req.body?.id;
  const kind = KINDS[await claim("gcp_claim_alert", id)];
  if (!kind) return res.status(404).json({ error: "No such alert." });

  const sent = await send(id, {
    ...kind,
    to: process.env.GCP_ALERT_TO,
    button: "Open the Studio",
    link: "https://guatemalachildrensproject.org/dev",
    note: "For privacy, their details are only shown there.",
  });
  return sent ? res.json({ sent }) : res.status(502).json({ error: "The email could not be sent." });
}
