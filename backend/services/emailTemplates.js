import { escapeHtml } from './parentReportBuilder.js';

function getAppBaseUrl() {
  return String(process.env.APP_PUBLIC_URL || 'https://tutor.balalpoulo.com').replace(/\/+$/, '');
}

/**
 * Wraps transactional email body content in a responsive, email-client-safe
 * Tutor Balal branded card layout (Gmail, Apple Mail, iOS Mail, Outlook friendly).
 */
export function renderBrandedEmailLayout({
  title,
  preheader = '',
  eyebrow = 'Tutor Balal • Grades K–6 Virtual Tutor',
  heading,
  subheading = '',
  bodyHtml,
  ctaLabel = '',
  ctaUrl = '',
  ctaColor = '#1d4ed8',
  footnoteHtml = '',
}) {
  const appUrl = getAppBaseUrl();
  const logoUrl = `${appUrl}/icon-192.png`;
  const aboutUrl = `${appUrl}/about`;
  const privacyUrl = `${appUrl}/legal/privacy`;

  const preheaderBlock = preheader
    ? `<div style="display:none;font-size:1px;color:#f1f5f9;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>`
    : '';

  const ctaBlock =
    ctaLabel && ctaUrl
      ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:24px auto 12px;">
          <tr>
            <td align="center" bgcolor="${escapeHtml(ctaColor)}" style="border-radius:12px;">
              <a href="${escapeHtml(ctaUrl)}" target="_blank" style="display:inline-block;padding:13px 26px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">
                ${escapeHtml(ctaLabel)}
              </a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 16px;text-align:center;font-size:12px;line-height:1.5;color:#64748b;word-break:break-all;">
          Button not working? Copy and paste this link:<br/>
          <a href="${escapeHtml(ctaUrl)}" style="color:#1d4ed8;text-decoration:underline;">${escapeHtml(ctaUrl)}</a>
        </p>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  ${preheaderBlock}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f5f9;">
    <tr>
      <td align="center" style="padding:28px 14px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:18px;overflow:hidden;">
          <!-- Brand Header -->
          <tr>
            <td bgcolor="#1d4ed8" style="background-color:#1d4ed8;background-image:linear-gradient(135deg,#1d4ed8,#0f766e);padding:24px 26px;color:#ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="56" valign="middle" style="padding-right:14px;">
                    <img src="${escapeHtml(logoUrl)}" alt="Tutor Balal" width="46" height="46" style="display:block;width:46px;height:46px;border-radius:12px;border:2px solid rgba(255,255,255,0.35);background:#ffffff;" />
                  </td>
                  <td valign="middle">
                    <div style="font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#dbeafe;margin-bottom:4px;">
                      ${escapeHtml(eyebrow)}
                    </div>
                    <h1 style="margin:0;font-size:21px;line-height:1.25;font-weight:800;color:#ffffff;">
                      ${escapeHtml(heading)}
                    </h1>
                    ${
                      subheading
                        ? `<p style="margin:5px 0 0;font-size:13px;line-height:1.45;color:#e0f2fe;">${escapeHtml(subheading)}</p>`
                        : ''
                    }
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:26px 26px 20px;font-size:15px;line-height:1.65;color:#334155;">
              ${bodyHtml}
              ${ctaBlock}
              ${
                footnoteHtml
                  ? `<div style="margin-top:16px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:13px;line-height:1.55;color:#64748b;">${footnoteHtml}</div>`
                  : ''
              }
            </td>
          </tr>
        </table>

        <!-- Footer -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;">
          <tr>
            <td align="center" style="padding:18px 12px 6px;font-size:12px;line-height:1.6;color:#64748b;">
              <strong style="color:#334155;">Tutor Balal</strong> by Balal Poulo • COPPA-Safe &amp; Zero Ads<br/>
              <a href="${escapeHtml(appUrl)}" style="color:#1d4ed8;text-decoration:none;font-weight:700;">Home</a>
              &nbsp;·&nbsp;
              <a href="${escapeHtml(aboutUrl)}" style="color:#1d4ed8;text-decoration:none;font-weight:700;">Our Story</a>
              &nbsp;·&nbsp;
              <a href="${escapeHtml(privacyUrl)}" style="color:#1d4ed8;text-decoration:none;font-weight:700;">Children’s Privacy</a>
              &nbsp;·&nbsp;
              <a href="mailto:tutor@balalpoulo.com" style="color:#64748b;text-decoration:none;">tutor@balalpoulo.com</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * 1. Parent Email Verification
 */
export function renderVerifyEmail({ parentName, verifyUrl }) {
  const safeName = escapeHtml(parentName || 'Parent');
  const subject = '🦉 Verify your Tutor Balal parent email';

  const html = renderBrandedEmailLayout({
    title: subject,
    preheader: 'Confirm your parent email address to unlock password recovery and family progress updates.',
    heading: `Welcome to Tutor Balal, ${parentName || 'Parent'}!`,
    subheading: 'One quick click to verify your parent email address.',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${safeName},</p>
      <p style="margin:0 0 14px;">
        Thanks for creating a family account on <strong>Tutor Balal</strong>! Please confirm your email address so you can reset your password anytime, receive optional weekly reading &amp; math progress digests, and manage your family’s privacy controls.
      </p>
      <div style="background-color:#eff6ff;border-left:4px solid #2563eb;border-radius:10px;padding:12px 14px;margin:16px 0 4px;font-size:13px;color:#1e3a8a;">
        <strong>🛡️ Parent-First Safety:</strong> Zero ads, zero chat rooms, parent-locked grade levels, and 4-digit PIN controls.
      </div>
    `,
    ctaLabel: '✅ Verify My Email Address',
    ctaUrl: verifyUrl,
    footnoteHtml:
      'This verification link expires in <strong>24 hours</strong>. If you didn’t create a Tutor Balal account, you can safely ignore this message.',
  });

  const text = [
    `Welcome to Tutor Balal, ${parentName || 'Parent'}!`,
    '',
    'Please verify your parent email address (expires in 24 hours):',
    verifyUrl,
    '',
    'If you did not create this account, you can safely ignore this email.',
    '— Tutor Balal (Balal Poulo) • https://tutor.balalpoulo.com',
  ].join('\n');

  return { subject, html, text };
}

/**
 * 2. Password Reset
 */
export function renderPasswordResetEmail({ parentName, resetUrl }) {
  const safeName = escapeHtml(parentName || 'Parent');
  const subject = '🔐 Reset your Tutor Balal parent password';

  const html = renderBrandedEmailLayout({
    title: subject,
    preheader: 'Use this single-use link (valid for 30 minutes) to choose a new Tutor Balal password.',
    heading: 'Reset Your Parent Password',
    subheading: 'Single-use secure link — expires in 30 minutes.',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${safeName},</p>
      <p style="margin:0 0 14px;">
        We received a request to reset the password for your <strong>Tutor Balal</strong> family account. Click the button below to choose a new password:
      </p>
      <div style="background-color:#fffbeb;border-left:4px solid #f59e0b;border-radius:10px;padding:12px 14px;margin:16px 0 4px;font-size:13px;color:#92400e;">
        <strong>⏱️ Security Notice:</strong> This link works once and expires in <strong>30 minutes</strong>. Your 4-digit Parent PIN will remain unchanged.
      </div>
    `,
    ctaLabel: '🔐 Choose a New Password',
    ctaUrl: resetUrl,
    footnoteHtml:
      'Didn’t request a password reset? You can safely ignore this email — your account and password have not been changed.',
  });

  const text = [
    `Hi ${parentName || 'Parent'},`,
    '',
    'Click the link below to reset your Tutor Balal parent password (single-use, expires in 30 minutes):',
    resetUrl,
    '',
    'If you did not request this reset, you can safely ignore this email.',
    '— Tutor Balal (Balal Poulo)',
  ].join('\n');

  return { subject, html, text };
}

/**
 * 3. Owner Notification: New Free Signup Waiting for Approval
 */
export function renderPendingSignupOwnerAlertEmail({
  parentName,
  parentEmail,
  childCount = 0,
  adminUrl,
}) {
  const subject = `🛡️ New Tutor Balal signup waiting for approval: ${parentName}`;
  const kidsLabel =
    childCount > 0 ? `${childCount} child ${childCount === 1 ? 'profile' : 'profiles'} added` : 'No child profile added yet';

  const html = renderBrandedEmailLayout({
    title: subject,
    preheader: `${parentName} (${parentEmail}) requested free access and is waiting in your Admin Console.`,
    eyebrow: 'Tutor Balal • Admin Approval Alert',
    heading: 'New Family Waiting for Approval',
    subheading: 'Free-mode anti-spam gate held this signup for your 1-click review.',
    bodyHtml: `
      <p style="margin:0 0 14px;">A new family just requested access to <strong>Tutor Balal</strong> while Payments are OFF:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin:14px 0 6px;">
        <tr>
          <td style="padding:14px 16px;font-size:14px;line-height:1.7;color:#334155;">
            <div><strong style="color:#0f172a;">Parent Name:</strong> ${escapeHtml(parentName)}</div>
            <div><strong style="color:#0f172a;">Email:</strong> ${escapeHtml(parentEmail)}</div>
            <div><strong style="color:#0f172a;">Children:</strong> ${escapeHtml(kidsLabel)}</div>
            <div><strong style="color:#0f172a;">Status:</strong> <span style="display:inline-block;background:#fef3c7;color:#92400e;font-weight:700;font-size:12px;padding:2px 8px;border-radius:999px;">⏳ Pending Approval</span></div>
          </td>
        </tr>
      </table>
      <p style="margin:12px 0 0;font-size:13px;color:#64748b;">
        They cannot sign in or use AI/voice credits until you click <strong>Approve</strong> in the Admin Console.
      </p>
    `,
    ctaLabel: '🛡️ Review & Approve in Admin Console',
    ctaUrl: adminUrl,
    ctaColor: '#0f766e',
  });

  const text = [
    'New Tutor Balal signup waiting for approval:',
    `Parent: ${parentName}`,
    `Email: ${parentEmail}`,
    `Children: ${kidsLabel}`,
    '',
    `Review & approve in Admin Console: ${adminUrl}`,
  ].join('\n');

  return { subject, html, text };
}

/**
 * 4. Account Approved Welcome Email (First email classmates' parents receive!)
 */
export function renderAccountApprovedEmail({ parentName, loginUrl }) {
  const safeName = escapeHtml(parentName || 'Parent');
  const subject = '🎉 Your Tutor Balal family account is approved!';

  const html = renderBrandedEmailLayout({
    title: subject,
    preheader: 'Your family account is active! Sign in and try a 1-minute Read-Aloud story or paste this week’s spelling list.',
    heading: 'You’re In! Welcome to Tutor Balal',
    subheading: 'Your family account has been approved and is ready to use.',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${safeName},</p>
      <p style="margin:0 0 14px;">
        Great news — your <strong>Tutor Balal</strong> family account has been approved! I built Tutor Balal at home for my own two elementary kids to make reading out loud, math practice, and weekly spelling feel calm and encouraging, and I’m so glad your family is trying it out.
      </p>
      <div style="background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:16px 18px;margin:16px 0 6px;">
        <div style="font-size:13px;font-weight:800;color:#166534;text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px;">
          ✨ 3 Easy Ways to Start Tonight (5 Minutes)
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size:14px;line-height:1.55;color:#1e293b;">
          <tr>
            <td width="28" valign="top" style="padding:3px 0;font-weight:800;color:#15803d;">1.</td>
            <td style="padding:3px 0;"><strong>Sign in &amp; pick your child’s grade</strong> (grades are parent-locked behind your 4-digit PIN).</td>
          </tr>
          <tr>
            <td width="28" valign="top" style="padding:3px 0;font-weight:800;color:#15803d;">2.</td>
            <td style="padding:3px 0;">Try a quick <strong>📖 Read-Aloud story</strong> or paste this week’s school spelling list into <strong>⚡ Quests</strong>.</td>
          </tr>
          <tr>
            <td width="28" valign="top" style="padding:3px 0;font-weight:800;color:#15803d;">3.</td>
            <td style="padding:3px 0;">Set a fun <strong>🎁 Family Prize Challenge</strong> (like Pizza Night or Movie Night) in the Parent Dashboard!</td>
          </tr>
        </table>
      </div>
    `,
    ctaLabel: '🚀 Sign In to Tutor Balal',
    ctaUrl: loginUrl,
    footnoteHtml:
      '<strong>Tip:</strong> On iPhone/iPad Safari tap <em>Share → Add to Home Screen</em>, or tap <em>Install App</em> on Android/Chrome to use Tutor Balal like a full-screen app.<br/><br/>Have feedback or a skill your child is working on? Just reply to this email — it goes straight to me! — <strong>Thierno</strong>',
  });

  const text = [
    `Hi ${parentName || 'Parent'},`,
    '',
    'Great news — your Tutor Balal family account has been approved and is ready to use!',
    '',
    '3 easy ways to start tonight (5 minutes):',
    '1. Sign in and set up your child’s grade level (locked behind your 4-digit Parent PIN).',
    '2. Try a 1-minute Read-Aloud story or paste this week’s school spelling list in Quests.',
    '3. Set a fun Family Prize Challenge in the Parent Dashboard.',
    '',
    `Sign in here: ${loginUrl}`,
    '',
    'Reply anytime with feedback — it goes straight to me!',
    '— Thierno, Creator of Tutor Balal (Balal Poulo)',
  ].join('\n');

  return { subject, html, text };
}

/**
 * 5. Admin Live Delivery Test Email
 */
export function renderAdminTestEmail({ provider, fromAddress, replyTo, sentAt }) {
  const subject = '🦉 Tutor Balal — Live Email Delivery Test';
  const appUrl = getAppBaseUrl();

  const html = renderBrandedEmailLayout({
    title: subject,
    preheader: `Live email delivery confirmed via ${provider}.`,
    eyebrow: 'Tutor Balal • Admin Diagnostics',
    heading: 'Live Email Delivery Is Working!',
    subheading: 'Your branded email styling and Resend transport are both verified.',
    bodyHtml: `
      <p style="margin:0 0 14px;">
        This test message was sent from your <strong>Tutor Balal Admin Console</strong> to confirm live delivery and preview your branded email layout.
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin:12px 0;">
        <tr>
          <td style="padding:14px 16px;font-size:14px;line-height:1.7;color:#334155;">
            <div><strong style="color:#0f172a;">Provider:</strong> <span style="color:#059669;font-weight:800;">${escapeHtml(String(provider || '').toUpperCase())}</span></div>
            <div><strong style="color:#0f172a;">From:</strong> <code>${escapeHtml(fromAddress)}</code></div>
            ${replyTo ? `<div><strong style="color:#0f172a;">Reply-To:</strong> <code>${escapeHtml(replyTo)}</code></div>` : ''}
            <div><strong style="color:#0f172a;">Timestamp:</strong> <code>${escapeHtml(sentAt)}</code></div>
          </td>
        </tr>
      </table>
      <p style="margin:12px 0 0;font-size:13px;color:#64748b;">
        All 5 production emails (Verification, Password Reset, Pending-Signup Owner Alerts, Account Approved Welcome, and Parent Progress Digests) are ready to deliver.
      </p>
    `,
    ctaLabel: '🛡️ Open Admin Console',
    ctaUrl: `${appUrl}/admin`,
  });

  const text = [
    'Tutor Balal Live Email Delivery Test',
    `Provider: ${provider}`,
    `From: ${fromAddress}`,
    replyTo ? `Reply-To: ${replyTo}` : '',
    `Timestamp: ${sentAt}`,
    '',
    `Admin Console: ${appUrl}/admin`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text };
}
