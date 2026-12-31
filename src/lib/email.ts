import { escapeHtml } from "./security";

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail({
  to,
  subject,
  html,
}: SendEmailParams): Promise<{ ok: boolean; id?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "RESEND_API_KEY not configured" };
  }

  const from = process.env.RESEND_FROM_EMAIL || "EventsCity <noreply@eventscity.online>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      console.error("Resend email error:", res.status, data);
      return { ok: false, error: data.message || `Resend error (${res.status})` };
    }

    return { ok: true, id: data.id };
  } catch (err) {
    console.error("Resend network error:", err);
    return { ok: false, error: "Network error sending email" };
  }
}

function wrapEmailLayout(title: string, bodyHtml: string) {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#fff6f0; padding:32px 16px; color:#0f172a;">
      <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #fed7aa; border-radius:16px; overflow:hidden;">
        <div style="background:#3d5c3d; padding:20px 24px; color:#ffffff;">
          <div style="font-size:12px; font-weight:800; letter-spacing:0.08em; text-transform:uppercase; color:#fed7aa;">EventsCity</div>
          <h1 style="margin:6px 0 0; font-size:20px; font-weight:800;">${escapeHtml(title)}</h1>
        </div>
        <div style="padding:24px; font-size:14px; line-height:1.6; color:#334155;">
          ${bodyHtml}
        </div>
        <div style="padding:14px 24px; background:#fff6f0; border-top:1px solid #fed7aa; font-size:12px; color:#64748b;">
          Powered by EventsCity &bull; Events Management System
        </div>
      </div>
    </div>
  `;
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  verifyUrl: string;
}) {
  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.verifyUrl);
  return sendEmail({
    to: params.to,
    subject: "Verify Your EventsCity Email Address",
    html: wrapEmailLayout(
      `Verify Your Email, ${params.name}`,
      `<p>Hi ${safeName},</p>
       <p>Please confirm your email address to activate your EventsCity account and sign in.</p>
       <p style="margin-top:20px;">
         <a href="${safeUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">Verify Email Address</a>
       </p>
       <p style="margin-top:16px; font-size:12px; color:#64748b;">This verification link expires in 24 hours.</p>`
    ),
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
}) {
  const safeName = escapeHtml(params.name);
  const safeEmail = escapeHtml(params.to);
  const safeUrl = escapeHtml(params.resetUrl);
  return sendEmail({
    to: params.to,
    subject: "Reset Your EventsCity Password",
    html: wrapEmailLayout(
      "Password Reset Request",
      `<p>Hi ${safeName},</p>
       <p>We received a request to reset the password for your EventsCity account (<strong>${safeEmail}</strong>).</p>
       <p style="margin-top:20px;">
         <a href="${safeUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">Reset Password</a>
       </p>
       <p style="margin-top:16px; font-size:12px; color:#64748b;">This link expires in 1 hour. If you did not request a password reset, you can safely ignore this email.</p>`
    ),
  });
}

export async function sendEventInviteEmail(params: {
  to: string;
  eventTitle: string;
  role: "ADMIN" | "CHECKIN";
  inviterName: string;
  inviteUrl: string;
}) {
  const roleLabel = params.role === "ADMIN" ? "Event Admin" : "Check-In Staff";
  const safeInviter = escapeHtml(params.inviterName);
  const safeTitle = escapeHtml(params.eventTitle);
  const safeEmail = escapeHtml(params.to);
  const safeUrl = escapeHtml(params.inviteUrl);
  return sendEmail({
    to: params.to,
    subject: `You're invited to ${params.eventTitle.slice(0, 80)} (${roleLabel})`,
    html: wrapEmailLayout(
      `Event Invitation: ${params.eventTitle}`,
      `<p><strong>${safeInviter}</strong> invited you to join <strong>${safeTitle}</strong> as <strong>${escapeHtml(roleLabel)}</strong>.</p>
       <p>If you don&apos;t have an EventsCity account yet, you can create one with <strong>${safeEmail}</strong> and accept the invitation right away.</p>
       <p style="margin-top:20px;">
         <a href="${safeUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">View &amp; Accept Invite</a>
       </p>`
    ),
  });
}

export async function sendOrgInviteEmail(params: {
  to: string;
  orgName: string;
  role: string;
  inviterName: string;
  inviteUrl: string;
}) {
  const safeInviter = escapeHtml(params.inviterName);
  const safeOrg = escapeHtml(params.orgName);
  const safeRole = escapeHtml(params.role);
  const safeEmail = escapeHtml(params.to);
  const safeUrl = escapeHtml(params.inviteUrl);
  return sendEmail({
    to: params.to,
    subject: `You're invited as Admin of ${params.orgName.slice(0, 80)} on EventsCity`,
    html: wrapEmailLayout(
      `Organization Admin Invite: ${params.orgName}`,
      `<p><strong>${safeInviter}</strong> invited you to join <strong>${safeOrg}</strong> as an <strong>Organization ${safeRole}</strong>.</p>
       <p>If you don&apos;t have an EventsCity account yet, create one with <strong>${safeEmail}</strong> and accept the invitation.</p>
       <p style="margin-top:20px;">
         <a href="${safeUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">Accept Organization Invite</a>
       </p>`
    ),
  });
}

export async function sendWithdrawalRequestAdminEmail(params: {
  to: string;
  eventTitle: string;
  amount: number;
  currency: string;
  provider: string;
  momoNumber: string;
  momoName: string;
  requesterName: string;
  requesterEmail: string;
  adminUrl: string;
}) {
  const safeEvent = escapeHtml(params.eventTitle);
  const safeCurrency = escapeHtml(params.currency);
  const safeAmount = escapeHtml(params.amount.toLocaleString());
  const safeProvider = escapeHtml(params.provider);
  const safeNumber = escapeHtml(params.momoNumber);
  const safeName = escapeHtml(params.momoName);
  const safeRequester = escapeHtml(params.requesterName || params.requesterEmail);
  const safeRequesterEmail = escapeHtml(params.requesterEmail);
  const safeUrl = escapeHtml(params.adminUrl);
  return sendEmail({
    to: params.to,
    subject: `New Withdrawal Request: ${params.currency} ${params.amount.toLocaleString()} — ${params.eventTitle.slice(0, 60)}`,
    html: wrapEmailLayout(
      "New Withdrawal Request",
      `<p>A new payout withdrawal request has been submitted on EventsCity.</p>
       <div style="background:#f8f6f0; border:1px solid #e5e7eb; border-radius:12px; padding:16px; margin:16px 0;">
         <p style="margin:0 0 6px;"><strong>Event:</strong> ${safeEvent}</p>
         <p style="margin:0 0 6px;"><strong>Amount:</strong> ${safeCurrency} ${safeAmount}</p>
         <p style="margin:0 0 6px;"><strong>Provider:</strong> ${safeProvider}</p>
         <p style="margin:0 0 6px;"><strong>Account Number:</strong> ${safeNumber}</p>
         <p style="margin:0 0 6px;"><strong>Account Name:</strong> ${safeName}</p>
         <p style="margin:0;"><strong>Requested By:</strong> ${safeRequester} (${safeRequesterEmail})</p>
       </div>
       <p style="margin-top:20px;">
         <a href="${safeUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">Review in Admin Dashboard</a>
       </p>`
    ),
  });
}

export async function sendWithdrawalAcceptedEmail(params: {
  to: string;
  eventTitle: string;
  amount: number;
  currency: string;
  provider: string;
  momoNumber: string;
  momoName: string;
  adminNote?: string | null;
  dashboardUrl: string;
}) {
  const safeEvent = escapeHtml(params.eventTitle);
  const safeCurrency = escapeHtml(params.currency);
  const safeAmount = escapeHtml(params.amount.toLocaleString());
  const safeProvider = escapeHtml(params.provider);
  const safeNumber = escapeHtml(params.momoNumber);
  const safeName = escapeHtml(params.momoName);
  const safeNote = params.adminNote ? escapeHtml(params.adminNote) : "";
  const safeUrl = escapeHtml(params.dashboardUrl);
  return sendEmail({
    to: params.to,
    subject: `Withdrawal Approved: ${params.currency} ${params.amount.toLocaleString()} — ${params.eventTitle.slice(0, 60)}`,
    html: wrapEmailLayout(
      "Withdrawal Request Accepted",
      `<p>Your withdrawal request for <strong>${safeEvent}</strong> has been accepted and marked as paid.</p>
       <div style="background:#f8f6f0; border:1px solid #e5e7eb; border-radius:12px; padding:16px; margin:16px 0;">
         <p style="margin:0 0 6px;"><strong>Amount:</strong> ${safeCurrency} ${safeAmount}</p>
         <p style="margin:0 0 6px;"><strong>Provider:</strong> ${safeProvider}</p>
         <p style="margin:0 0 6px;"><strong>Account Number:</strong> ${safeNumber}</p>
         <p style="margin:0;"><strong>Account Name:</strong> ${safeName}</p>
         ${safeNote ? `<p style="margin:8px 0 0;"><strong>Admin Note:</strong> ${safeNote}</p>` : ""}
       </div>
       <p style="margin-top:20px;">
         <a href="${safeUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">View Balance in Event Dashboard</a>
       </p>`
    ),
  });
}

export async function sendTicketConfirmationEmail(params: {
  to: string;
  guestName: string;
  eventTitle: string;
  eventDate: string;
  eventLocation: string;
  referenceCode: string;
  ticketToken: string;
  ticketCount: number;
  amountPaid: number;
  currency: string;
  eventUrl: string;
  joinUrl?: string | null;
}) {
  const safeName = escapeHtml(params.guestName);
  const safeTitle = escapeHtml(params.eventTitle);
  const safeDate = escapeHtml(params.eventDate);
  const safeLoc = escapeHtml(params.eventLocation);
  const safeRef = escapeHtml(params.referenceCode);
  const safeToken = escapeHtml(params.ticketToken);
  const safeEventUrl = escapeHtml(params.eventUrl);
  const safeJoinUrl = params.joinUrl ? escapeHtml(params.joinUrl) : "";

  return sendEmail({
    to: params.to,
    subject: `Your Event Pass: ${params.eventTitle.slice(0, 70)} (${params.referenceCode})`,
    html: wrapEmailLayout(
      `You're Registered for ${params.eventTitle}`,
      `<p>Hi ${safeName},</p>
       <p>Your registration is confirmed! Keep this pass ready for check-in.</p>
       <div style="background:#f8f6f0; border:1px solid #e5e7eb; border-radius:12px; padding:16px; margin:16px 0;">
         <p style="margin:0 0 6px;"><strong>Event:</strong> ${safeTitle}</p>
         <p style="margin:0 0 6px;"><strong>Date:</strong> ${safeDate}</p>
         <p style="margin:0 0 6px;"><strong>Location:</strong> ${safeLoc}</p>
         <p style="margin:0 0 6px;"><strong>Passes:</strong> ${params.ticketCount}</p>
         ${
           params.amountPaid > 0
             ? `<p style="margin:0 0 6px;"><strong>Amount Paid:</strong> ${params.amountPaid.toLocaleString()} ${escapeHtml(params.currency)}</p>`
             : ""
         }
         <p style="margin:0 0 6px;"><strong>Reference Code:</strong> <span style="font-family:monospace;">${safeRef}</span></p>
         <p style="margin:0;"><strong>Ticket Token:</strong> <span style="font-family:monospace;">${safeToken}</span></p>
       </div>
       ${
         safeJoinUrl
           ? `<p style="margin-top:18px;">
                <a href="${safeJoinUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">Open Secure Online Check-In Gate</a>
              </p>
              <p style="font-size:12px; color:#64748b;">This personal check-in link is tied to your ticket and unlocks automatically before the event starts.</p>`
           : `<p style="margin-top:18px;">
                <a href="${safeEventUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">View Event Page</a>
              </p>`
       }`
    ),
  });
}

export async function sendOnlineOtpEmail(params: {
  to: string;
  guestName: string;
  eventTitle: string;
  otpCode: string;
}) {
  const safeName = escapeHtml(params.guestName);
  const safeTitle = escapeHtml(params.eventTitle);
  const safeOtp = escapeHtml(params.otpCode);

  return sendEmail({
    to: params.to,
    subject: `${params.otpCode} — Your EventsCity Online Check-In Code`,
    html: wrapEmailLayout(
      "Online Event Check-In Verification",
      `<p>Hi ${safeName},</p>
       <p>Use this one-time verification code to check in and join <strong>${safeTitle}</strong>:</p>
       <div style="text-align:center; margin:20px 0;">
         <div style="display:inline-block; font-family:monospace; font-size:32px; font-weight:900; letter-spacing:8px; background:#f8f6f0; border:2px solid #3d5c3d; border-radius:12px; padding:14px 28px; color:#0f172a;">
           ${safeOtp}
         </div>
       </div>
       <p style="font-size:12px; color:#64748b;">This code expires in 10 minutes. Do not share it — your ticket only allows one active device at a time.</p>`
    ),
  });
}
