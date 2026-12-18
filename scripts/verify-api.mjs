const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function run() {
  console.log(`Running API verification against ${BASE}...`);

  // 1. Health check
  const healthRes = await fetch(`${BASE}/api/health`);
  const health = await healthRes.json();
  assert(healthRes.ok && health.ok && health.database === "connected", "Health check failed");
  console.log("✓ /api/health passed:", health.paymentGateway);

  // 2. List seeded events
  const listRes = await fetch(`${BASE}/api/events`);
  const listData = await listRes.json();
  assert(listRes.ok && Array.isArray(listData.events) && listData.events.length >= 6, "Seeded events missing");
  console.log(`✓ /api/events returned ${listData.events.length} seeded flyers`);

  // 3. Login with demo account
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "demo@eventflyer.io",
      password: "EventFlyer2026!",
    }),
  });
  const loginData = await loginRes.json();
  assert(loginRes.ok && loginData.user?.email === "demo@eventflyer.io", "Demo login failed");
  const cookie = loginRes.headers.get("set-cookie")?.split(";")[0] || "";
  assert(cookie.includes("ef_session="), "Session cookie not set");
  console.log("✓ /api/auth/login passed & session cookie received");

  // 4. Upload local image & fetch it back
  const pngBase64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const pngBuf = Buffer.from(pngBase64, "base64");
  const formData = new FormData();
  formData.append("file", new Blob([pngBuf], { type: "image/png" }), "test-flyer.png");

  const uploadRes = await fetch(`${BASE}/api/upload`, {
    method: "POST",
    body: formData,
  });
  const uploadData = await uploadRes.json();
  assert(uploadRes.status === 201 && uploadData.url?.startsWith("/api/files/"), "Image upload failed");

  const fileRes = await fetch(`${BASE}${uploadData.url}`);
  assert(fileRes.ok && fileRes.headers.get("content-type")?.includes("image/png"), "Uploaded file fetch failed");
  console.log("✓ /api/upload & /api/files/[filename] passed:", uploadData.url);

  // 5. Create event flyer
  const createRes = await fetch(`${BASE}/api/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify({
      title: "Automated Test Cyber Summit",
      tagline: "Full-stack verification flyer",
      description: "Created by automated verification suite to test PostgreSQL persistence.",
      category: "Tech & AI",
      theme: "ocean-pulse",
      layout: "poster",
      coverImageUrl: uploadData.url,
      flyerBadge: "TEST",
      startDate: new Date(Date.now() + 86400000 * 10).toISOString(),
      isOnline: false,
      venueName: "Verification Hall",
      city: "Douala",
      country: "Cameroon",
      organizerName: "QA Bot",
      tags: ["Test", "QA"],
      status: "PUBLISHED",
    }),
  });
  const createData = await createRes.json();
  assert(createRes.status === 201 && createData.event?.id, "Event creation failed");
  const createdId = createData.event.id;
  console.log("✓ POST /api/events passed:", createData.event.slug);

  // 6. Submit RSVP
  const rsvpRes = await fetch(`${BASE}/api/events/${createdId}/rsvp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      guestName: "QA Attendee",
      guestEmail: "qa-attendee@eventflyer.io",
      ticketCount: 2,
    }),
  });
  const rsvpData = await rsvpRes.json();
  assert(rsvpRes.status === 201 && rsvpData.totalRsvps === 1, "RSVP failed");
  console.log("✓ POST /api/events/[id]/rsvp passed");

  // 7. PayUnit payment backend lifecycle
  const payInitRes = await fetch(`${BASE}/api/payments/initialize`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify({
      planCode: "PRO_PROMOTE",
      eventId: createdId,
      paymentCountry: "CM",
    }),
  });
  const payInitData = await payInitRes.json();
  assert(payInitRes.status === 201 && payInitData.transaction?.transactionId, "PayUnit init failed");
  const txId = payInitData.transaction.transactionId;

  const hookRes = await fetch(`${BASE}/api/payments/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transaction_id: txId,
      transaction_status: "SUCCESS",
      payment_gateway: "CM_MTNMOMO",
    }),
  });
  const hookData = await hookRes.json();
  assert(hookRes.ok && hookData.transaction?.status === "SUCCESS", "PayUnit webhook failed");

  const verifyRes = await fetch(`${BASE}/api/payments/verify?transactionId=${encodeURIComponent(txId)}`);
  const verifyData = await verifyRes.json();
  assert(verifyRes.ok && verifyData.transaction?.status === "SUCCESS", "PayUnit verify failed");
  console.log("✓ PayUnit backend (initialize -> webhook -> verify) passed:", txId);

  // 8. Cleanup test event
  const delRes = await fetch(`${BASE}/api/events/${createdId}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });
  assert(delRes.ok, "Event cleanup delete failed");
  console.log("✓ DELETE /api/events/[id] cleanup passed");

  console.log("\nALL API & DATABASE TESTS PASSED!");
}

run().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
