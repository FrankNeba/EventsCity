import QRCode from "qrcode";

export interface CertificateConfig {
  nameYPercent: number; // 0..100 vertical position of attendee name
  nameXPercent: number; // 0..100 horizontal center of attendee name
  nameColor: string;
  nameFontSize: number; // px on 1600x1131 canvas
  showDate: boolean;
  dateYPercent: number;
  dateColor: string;
  showQr: boolean;
  qrPosition: "bottom-right" | "bottom-left" | "top-right";
  subtitleText?: string;
}

export const DEFAULT_CERTIFICATE_CONFIG: CertificateConfig = {
  nameYPercent: 50,
  nameXPercent: 50,
  nameColor: "#0f172a",
  nameFontSize: 74,
  showDate: true,
  dateYPercent: 72,
  dateColor: "#334155",
  showQr: true,
  qrPosition: "bottom-right",
  subtitleText: "Certificate of Participation",
};

export interface CertificateRenderPayload {
  attendeeName: string;
  eventTitle: string;
  eventDate: string;
  organizerName: string;
  certificateCode: string;
  verifyUrl: string;
  accentColor: string;
  secondaryColor: string;
  templateUrl?: string | null;
  config?: Partial<CertificateConfig> | null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Render an A4-landscape (1600 x 1131) certificate onto a Canvas — supporting both
 * organizer-uploaded custom certificate designs AND a crisp built-in default template.
 */
export async function renderCertificateCanvas(
  payload: CertificateRenderPayload
): Promise<HTMLCanvasElement> {
  const W = 1600;
  const H = 1131;
  const cfg: CertificateConfig = {
    ...DEFAULT_CERTIFICATE_CONFIG,
    ...(payload.config || {}),
  };

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  // 1. Background: custom uploaded design OR elegant built-in EventsCity template
  if (payload.templateUrl) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    try {
      const bg = await loadImage(payload.templateUrl);
      // Draw full custom certificate design cleanly without clipping
      const scale = Math.min(W / bg.naturalWidth, H / bg.naturalHeight);
      const dw = bg.naturalWidth * scale;
      const dh = bg.naturalHeight * scale;
      ctx.drawImage(bg, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } catch {
      drawBuiltInTemplate(ctx, W, H, payload, cfg);
    }
  } else {
    drawBuiltInTemplate(ctx, W, H, payload, cfg);
  }

  // 2. Attendee Name Overlay
  const nameX = (cfg.nameXPercent / 100) * W;
  const nameY = (cfg.nameYPercent / 100) * H;
  ctx.save();
  ctx.fillStyle = cfg.nameColor || "#0f172a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let fontSize = cfg.nameFontSize || 74;
  ctx.font = `800 ${fontSize}px Georgia, "Times New Roman", serif`;
  const maxNameWidth = W * 0.78;
  while (ctx.measureText(payload.attendeeName).width > maxNameWidth && fontSize > 32) {
    fontSize -= 4;
    ctx.font = `800 ${fontSize}px Georgia, "Times New Roman", serif`;
  }
  ctx.fillText(payload.attendeeName, nameX, nameY);
  ctx.restore();

  // 3. Optional Date & Verification ID line
  if (cfg.showDate) {
    ctx.save();
    ctx.fillStyle = cfg.dateColor || "#334155";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 26px system-ui, -apple-system, sans-serif`;
    const dateY = (cfg.dateYPercent / 100) * H;
    ctx.fillText(
      `${payload.eventDate}  •  ID: ${payload.certificateCode}`,
      W / 2,
      dateY
    );
    ctx.restore();
  }

  // 4. Verification QR Code
  if (cfg.showQr) {
    const qrDataUrl = await QRCode.toDataURL(payload.verifyUrl, {
      width: 190,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    });
    const qrImg = await loadImage(qrDataUrl);
    const qrSize = 152;
    const pad = 64;
    let qx = W - qrSize - pad;
    let qy = H - qrSize - pad;
    if (cfg.qrPosition === "bottom-left") {
      qx = pad;
      qy = H - qrSize - pad;
    } else if (cfg.qrPosition === "top-right") {
      qx = W - qrSize - pad;
      qy = pad;
    }

    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(qx - 10, qy - 10, qrSize + 20, qrSize + 40);
    ctx.strokeStyle = "rgba(15,23,42,0.18)";
    ctx.lineWidth = 2;
    ctx.strokeRect(qx - 10, qy - 10, qrSize + 20, qrSize + 40);
    ctx.drawImage(qrImg, qx, qy, qrSize, qrSize);
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 15px monospace";
    ctx.textAlign = "center";
    ctx.fillText(payload.certificateCode, qx + qrSize / 2, qy + qrSize + 19);
    ctx.restore();
  }

  return canvas;
}

function drawBuiltInTemplate(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  payload: CertificateRenderPayload,
  cfg: CertificateConfig
) {
  const accent = payload.accentColor || "#3d5c3d";
  const secondary = payload.secondaryColor || "#fed7aa";

  ctx.fillStyle = "#fffaf5";
  ctx.fillRect(0, 0, W, H);

  // Outer brand border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 24;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Inner accent border
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 6;
  ctx.strokeRect(64, 64, W - 128, H - 128);

  // Top Header
  ctx.fillStyle = accent;
  ctx.textAlign = "center";
  ctx.font = "900 28px system-ui, sans-serif";
  ctx.fillText((cfg.subtitleText || "CERTIFICATE OF ATTENDANCE").toUpperCase(), W / 2, 175);

  ctx.fillStyle = "#475569";
  ctx.font = "600 26px system-ui, sans-serif";
  ctx.fillText("THIS IS TO CERTIFY THAT", W / 2, 245);

  // Underline under attendee name area
  const nameY = (cfg.nameYPercent / 100) * H;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W * 0.22, nameY + 56);
  ctx.lineTo(W * 0.78, nameY + 56);
  ctx.stroke();

  // Event title
  ctx.fillStyle = "#334155";
  ctx.font = "600 26px system-ui, sans-serif";
  ctx.fillText("actively attended and participated in", W / 2, nameY + 115);

  ctx.fillStyle = "#0f172a";
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.fillText(payload.eventTitle.slice(0, 60), W / 2, nameY + 175);

  // Organizer Signature line
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "left";
  ctx.font = "800 30px Georgia, serif";
  ctx.fillText(payload.organizerName, 120, H - 155);
  ctx.fillStyle = "#64748b";
  ctx.font = "600 20px system-ui, sans-serif";
  ctx.fillText("Event Organizer", 120, H - 120);
}

/**
 * Wrap a JPEG data URL into a clean single-page A4-Landscape PDF (842 x 595 pt)
 * with zero external PDF libraries.
 */
function buildSingleImagePdfBlob(jpegBytes: Uint8Array, imgW: number, imgH: number): Blob {
  const pageW = 842;
  const pageH = 595;
  const enc = new TextEncoder();

  const parts: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    parts.push(b);
    bytePos += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    parts.push(b);
    bytePos += b.length;
  };

  pushStr("%PDF-1.4\n");

  // 1: Catalog
  offsets.push(bytePos);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // 2: Pages
  offsets.push(bytePos);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // 3: Page
  offsets.push(bytePos);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>\nendobj\n`
  );

  // 4: Content stream
  const content = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q\n`;
  offsets.push(bytePos);
  pushStr(`4 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);

  // 5: Image XObject (DCTDecode / JPEG)
  offsets.push(bytePos);
  pushStr(
    `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  const xrefPos = bytePos;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const blobParts: BlobPart[] = parts.map((p) => {
    const copy = new Uint8Array(p.byteLength);
    copy.set(p);
    return copy.buffer;
  });
  return new Blob(blobParts, { type: "application/pdf" });
}

export async function downloadCertificatePdf(payload: CertificateRenderPayload) {
  const canvas = await renderCertificateCanvas(payload);
  const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.94);
  const base64 = jpegDataUrl.split(",")[1] || "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const blob = buildSingleImagePdfBlob(bytes, canvas.width, canvas.height);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${payload.certificateCode}-certificate.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
