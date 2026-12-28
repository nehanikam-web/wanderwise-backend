const nodemailer = require('nodemailer');
const env = require('../config/env');

const isConfigured = () => Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);

let transport;
const getTransport = () =>
  (transport ||= nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
    connectionTimeout: 10000,
  }));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const layout = (title, lines, button) => `
<div style="font-family:Arial,sans-serif;max-width:540px;margin:auto;border:1px solid #e8e0cf;border-radius:14px;overflow:hidden">
  <div style="background:#123d30;color:#fff;padding:20px 26px;font-size:20px">WanderWise</div>
  <div style="padding:26px;color:#1f2a26;line-height:1.6">
    <h2 style="margin-top:0">${esc(title)}</h2>
    ${lines.map((l) => `<p>${esc(l)}</p>`).join('')}
    ${button ? `<p><a href="${esc(button.url)}" style="background:#123d30;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">${esc(button.text)}</a></p>` : ''}
  </div>
</div>`;

/** Returns { sent } and never reports success when SMTP failed. */
async function send({ to, subject, title, lines, button, replyTo }) {
  if (!isConfigured() || !to) {
    if (!env.isProd && button) console.log(`[dev] Email not configured. Link for ${to}: ${button.url}`);
    return { sent: false, reason: 'Email service is not configured.' };
  }
  try {
    await getTransport().sendMail({
      from: env.mailFrom,
      to,
      replyTo,
      subject,
      text: [title, ...lines, button?.url].filter(Boolean).join('\n\n'),
      html: layout(title, lines, button),
    });
    return { sent: true };
  } catch (err) {
    console.error('Email failed:', err.message);
    return { sent: false, reason: 'The email could not be delivered.' };
  }
}

module.exports = { send, isConfigured };
