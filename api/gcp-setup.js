import process from "node:process";
import { claim, send, SUPABASE } from "../lib/gcp-email.js";

// Sends the "set your password" email when an owner adds someone to the Guatemala Children's Project Studio
// (gcp/supabase/migrations/20261229000100_setup_emails.sql).
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!process.env.RESEND_API_KEY) {
    console.error("gcp-setup: RESEND_API_KEY is missing");
    return res.status(500).json({ error: "Email is not configured." });
  }
  const id = req.body?.id;
  const setup = await claim("gcp_claim_setup_email", id);
  if (!setup) return res.status(404).json({ error: "No such email." });

  const query = new URLSearchParams({ token: setup.token_hash, type: setup.action, redirect_to: setup.redirect_to });
  const sent = await send(id, {
    to: setup.email,
    subject: "Set up your GCP Studio login",
    line: "You’ve been added to the GCP Studio, where the website, trip registrations and messages are managed. Pick a password to get in.",
    button: "Set your password",
    link: `${SUPABASE}/auth/v1/verify?${query}`,
    note: "This link works once, for 1 hour. If it stops working, ask whoever added you to add your email again. If you weren’t expecting this, you can ignore it.",
  });
  return sent ? res.json({ sent }) : res.status(502).json({ error: "The email could not be sent." });
}
