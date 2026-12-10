/** Gmail SMTP (INTEGRATIONS §3). Recipients are chosen by key, never typed: mail only goes to our own inboxes. */
import nodemailer from "nodemailer";

export const RECIPIENTS = { self: "GMAIL_USER", test: "TEST_EMAIL_TO", stakeholder: "STAKEHOLDER_EMAIL_TO" } as const;
export type RecipientKey = keyof typeof RECIPIENTS;

export class MailError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

export async function sendMail(m: { to: RecipientKey; subject: string; html: string; text: string; headers?: Record<string, string> }) {
  const env = RECIPIENTS[m.to];
  const address = process.env[env];
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) throw new MailError("GMAIL_USER / GMAIL_APP_PASSWORD are not set on this server", 503);
  if (!address) throw new MailError(`${env} is not set on this server`, 503);
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } });
  const info = await t.sendMail({ from: `"Shubham at SBL.so (demo)" <${process.env.GMAIL_USER}>`, to: address, subject: m.subject, text: m.text, html: m.html, headers: m.headers });
  if (!info.accepted?.length) throw new MailError(`Gmail did not accept the message: ${info.response}`);
  return { messageId: info.messageId as string };
}
