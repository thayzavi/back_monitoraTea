import nodemailer from "nodemailer";
import { env } from "../config/env.js";
const transport = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      auth: env.SMTP_USER
        ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
        : undefined,
    })
  : null;
export async function sendMail({ to, subject, text }) {
  if (!transport) {
    console.info(`[e-mail dev] para=${to} assunto=${subject}\n${text}`);
    return { simulated: true };
  }
  return transport.sendMail({ from: env.EMAIL_FROM, to, subject, text });
}
