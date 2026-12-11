/** Sends the sign-in code through Resend's HTTP API (no SDK needed). */
import type { Env } from "./auth";

export async function sendCode(env: Pick<Env, "RESEND_API_KEY" | "EMAIL_FROM" | "ENVIRONMENT">, to: string, code: string): Promise<void> {
  if (!env.RESEND_API_KEY) {
    // Local development: no email service. Never log codes in production.
    if (env.ENVIRONMENT === "development") console.log(`[dev] GiftPixie sign-in code for ${to}: ${code}`);
    else console.error("RESEND_API_KEY is not set; sign-in email not sent.");
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: env.EMAIL_FROM || "GiftPixie <hello@giftplanner.helloloucreative.com>",
      to: [to],
      subject: `${code} is your GiftPixie sign-in code`,
      text: `Your GiftPixie sign-in code is ${code}\n\nIt works for 10 minutes. If you didn't ask for it, you can ignore this email.`,
      html: codeEmail(code),
    }),
  });
  // Log the status only: never the address or the code.
  if (!res.ok) console.error(`Resend failed: ${res.status}`);
}

const codeEmail = (code: string) => `<!doctype html><html><body style="margin:0;background:#E5FAFC;font-family:Arial,Helvetica,sans-serif;color:#0b3b44">
<div style="max-width:440px;margin:0 auto;padding:32px 24px">
  <p style="font-size:22px;font-weight:700;color:#006B80;margin:0 0 20px">GiftPixie</p>
  <div style="background:#fff;border-radius:16px;padding:28px 24px;text-align:center">
    <p style="margin:0 0 12px;font-size:16px">Your sign-in code</p>
    <p style="margin:0 0 16px;font-size:36px;letter-spacing:8px;font-weight:700;color:#006B80">${code}</p>
    <p style="margin:0;font-size:14px;color:#4a6b72">It works for 10 minutes. If you didn't ask for it, you can ignore this email.</p>
  </div>
  <p style="font-size:12px;color:#4a6b72;margin:20px 0 0;text-align:center">Hello Lou Creative LLC</p>
</div></body></html>`;
