import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { logAppError } from './errorLogger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const previewsDir = path.resolve(__dirname, '..', 'public', 'email-previews');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Parses and validates up to 3 comma-separated recipient email addresses (primary + up to 2 extra).
 */
export function parseRecipientEmails(raw, fallbackEmail = '') {
  const source = String(raw || '').trim() || String(fallbackEmail || '').trim();
  const candidates = source
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const unique = [...new Set(candidates)].filter((e) => EMAIL_REGEX.test(e)).slice(0, 3);
  return unique;
}

/**
 * Reports active email transport configuration without leaking secrets.
 */
export function getEmailProviderStatus() {
  const configuredProvider = String(process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
  const hasResendKey = Boolean(
    process.env.RESEND_API_KEY && process.env.RESEND_API_KEY !== 'your_resend_api_key'
  );
  const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

  let provider = configuredProvider;
  if (!provider) {
    provider = hasResendKey ? 'resend' : hasSmtp ? 'smtp' : 'preview';
  }

  const fromAddress =
    process.env.EMAIL_FROM || 'Tutor Balal <onboarding@resend.dev>';
  const replyTo = String(process.env.EMAIL_REPLY_TO || '').trim() || null;

  const configured =
    (provider === 'resend' && hasResendKey) ||
    (provider === 'smtp' && hasSmtp);

  return {
    provider: configured ? provider : 'preview',
    configured,
    fromAddress,
    replyTo,
  };
}

/**
 * Sends a rendered progress email via Resend HTTP API, optional SMTP, or local preview mode.
 */
export async function sendEmail({ to, subject, html, text }) {
  const recipients = Array.isArray(to) ? to : parseRecipientEmails(to);
  if (recipients.length === 0) {
    const err = new Error('Please enter at least one valid recipient email address.');
    err.statusCode = 400;
    throw err;
  }

  const statusInfo = getEmailProviderStatus();

  if (statusInfo.provider === 'resend' && statusInfo.configured) {
    try {
      const payload = {
        from: statusInfo.fromAddress,
        to: recipients,
        subject,
        html,
        text,
        ...(statusInfo.replyTo ? { reply_to: statusInfo.replyTo } : {}),
      };
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new Error(`Resend API error (${response.status}): ${errBody.slice(0, 240)}`);
      }

      const data = await response.json().catch(() => ({}));
      return {
        provider: 'resend',
        status: 'sent',
        messageId: data?.id || null,
        recipients,
      };
    } catch (err) {
      logAppError({
        severity: 'error',
        source: 'email',
        errorCode: 'RESEND_SEND_FAILED',
        method: 'EMAIL',
        path: 'resend:send',
        message: `Email "${String(subject || '').slice(0, 80)}" failed: ${err?.message || err}`,
        stack: err?.stack || null,
      }).catch(() => {});
      throw err;
    }
  }

  if (statusInfo.provider === 'smtp' && statusInfo.configured) {
    try {
      let nodemailer;
      try {
        const mod = await import('nodemailer');
        nodemailer = mod.default || mod;
      } catch {
        throw new Error(
          'SMTP mode requires the "nodemailer" package. Run "npm --prefix backend install nodemailer" or switch EMAIL_PROVIDER=resend.'
        );
      }

      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      const info = await transporter.sendMail({
        from: statusInfo.fromAddress,
        ...(statusInfo.replyTo ? { replyTo: statusInfo.replyTo } : {}),
        to: recipients.join(', '),
        subject,
        text,
        html,
      });

      return {
        provider: 'smtp',
        status: 'sent',
        messageId: info?.messageId || null,
        recipients,
      };
    } catch (err) {
      logAppError({
        severity: 'error',
        source: 'email',
        errorCode: 'SMTP_SEND_FAILED',
        method: 'EMAIL',
        path: 'smtp:send',
        message: `Email "${String(subject || '').slice(0, 80)}" failed: ${err?.message || err}`,
        stack: err?.stack || null,
      }).catch(() => {});
      throw err;
    }
  }

  // Local dev preview fallback: write HTML snapshot to backend/public/email-previews/
  let previewFile = null;
  try {
    await fs.mkdir(previewsDir, { recursive: true });
    const fileName = `parent-update-${Date.now()}.html`;
    await fs.writeFile(path.join(previewsDir, fileName), html, 'utf8');
    previewFile = fileName;
  } catch {
    // Non-fatal
  }

  return {
    provider: 'preview',
    status: 'preview',
    messageId: previewFile,
    recipients,
    note: 'Preview mode active (no live email sent yet). Add RESEND_API_KEY and EMAIL_FROM to .env to deliver live emails.',
  };
}
