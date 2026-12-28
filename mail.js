import nodemailer from 'nodemailer';

export const mailReady = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function sendMail(to, subject, text) {
  if (!mailReady()) return console.log('Email not configured, skipped:', subject);
  try {
    const { SMTP_HOST = 'smtp.gmail.com', SMTP_PORT = 465, SMTP_USER, SMTP_PASS } = process.env;
    await nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT), secure: Number(SMTP_PORT) === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } })
      .sendMail({ from: `WanderWise <${SMTP_USER}>`, to, subject, text,
        html: `<div style="font-family:Arial;padding:24px"><h2 style="color:#1f4a38">WanderWise</h2><p style="white-space:pre-line">${esc(text)}</p></div>` });
  } catch (e) { console.error('Email failed:', e.message); }
}
