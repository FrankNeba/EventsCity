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
          <h1 style="margin:6px 0 0; font-size:20px; font-weight:800;">${title}</h1>
        </div>
        <div style="padding:24px; font-size:14px; line-height:1.6; color:#334155;">
          ${bodyHtml}
        </div>
        <div style="padding:14px 24px; background:#fff6f0; border-top:1px solid #fed7aa; font-size:12px; color:#64748b;">
          Powered by EventsCity • Events Management System
        </div>
      </div>
    </div>
  `;
}

export async function sendWelcomeEmail(params: { to: string; name: string; studioUrl: string }) {
  return sendEmail({
    to: params.to,
    subject: "Welcome to EventsCity — Your Studio is Ready",
    html: wrapEmailLayout(
      `Welcome, ${params.name}!`,
      `<p>Your EventsCity account has been created.</p>
       <p>You can now create events, design flyers, launch I Will Be There campaigns, manage ticket sales, and run door QR check-in from your Studio.</p>
       <p style="margin-top:20px;">
         <a href="${params.studioUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">Open My Studio</a>
       </p>`
    ),
  });
}

export async function sendLoginAlertEmail(params: { to: string; name: string; studioUrl: string }) {
  return sendEmail({
    to: params.to,
    subject: "New Sign-In to Your EventsCity Account",
    html: wrapEmailLayout(
      "New Sign-In Detected",
      `<p>Hi ${params.name},</p>
       <p>A new sign-in to your EventsCity account (<strong>${params.to}</strong>) just occurred.</p>
       <p style="margin-top:16px;">
         <a href="${params.studioUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:10px 18px; border-radius:10px;">Go to Studio</a>
       </p>`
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
  return sendEmail({
    to: params.to,
    subject: `You're invited to ${params.eventTitle} (${roleLabel})`,
    html: wrapEmailLayout(
      `Event Invitation: ${params.eventTitle}`,
      `<p><strong>${params.inviterName}</strong> invited you to join <strong>${params.eventTitle}</strong> as <strong>${roleLabel}</strong>.</p>
       <p>If you don&apos;t have an EventsCity account yet, you can create one with <strong>${params.to}</strong> and accept the invitation right away.</p>
       <p style="margin-top:20px;">
         <a href="${params.inviteUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">View &amp; Accept Invite</a>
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
  return sendEmail({
    to: params.to,
    subject: `You're invited as Admin of ${params.orgName} on EventsCity`,
    html: wrapEmailLayout(
      `Organization Admin Invite: ${params.orgName}`,
      `<p><strong>${params.inviterName}</strong> invited you to join <strong>${params.orgName}</strong> as an <strong>Organization ${params.role}</strong>.</p>
       <p>If you don&apos;t have an EventsCity account yet, create one with <strong>${params.to}</strong> and accept the invitation.</p>
       <p style="margin-top:20px;">
         <a href="${params.inviteUrl}" style="display:inline-block; background:#3d5c3d; color:#ffffff; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:10px;">Accept Organization Invite</a>
       </p>`
    ),
  });
}
