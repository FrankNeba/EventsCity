import type { IWillBeThereTemplate } from "./design-schema";

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

async function loadImageReliable(src: string): Promise<HTMLImageElement> {
  let objectUrl: string | null = null;
  let resolvedSrc = src;

  // Fetch non-data URLs as Blob first so iOS Safari never skips cross-origin or cached images
  if (!src.startsWith("data:") && !src.startsWith("blob:")) {
    try {
      const res = await fetch(src, { credentials: "same-origin" });
      if (res.ok) {
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        resolvedSrc = objectUrl;
      }
    } catch {
      // Fall back to direct image URL
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!resolvedSrc.startsWith("data:") && !resolvedSrc.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode().catch(() => {});
        }
      } finally {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        resolve(img);
      }
    };
    img.onerror = (err) => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = resolvedSrc;
  });
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  const totalHeight = lines.length * lineHeight;
  const startY = y - totalHeight / 2 + lineHeight / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, x, startY + i * lineHeight, maxWidth);
  });
}

export async function renderIWillBeTherePngBlob(params: {
  tpl: IWillBeThereTemplate;
  headline: string;
  eventTitle: string;
  eventCategory: string;
  formattedDate: string;
  locationLabel: string;
  participantName: string;
  photoDataUrl: string | null;
  zoom: number;
  offsetX: number;
  offsetY: number;
}): Promise<Blob> {
  const {
    tpl,
    headline,
    eventTitle,
    eventCategory,
    formattedDate,
    locationLabel,
    participantName,
    photoDataUrl,
    zoom,
    offsetX,
    offsetY,
  } = params;

  // Keep canvas within iOS Safari memory-safe bounds while preserving aspect ratio
  const maxDim = 2048;
  const rawMax = Math.max(tpl.width, tpl.height);
  const exportScale = rawMax > maxDim ? maxDim / rawMax : 1;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(tpl.width * exportScale);
  canvas.height = Math.round(tpl.height * exportScale);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }
  ctx.scale(exportScale, exportScale);

  const W = tpl.width;
  const H = tpl.height;

  // 1. Background / Ready-made design
  if (tpl.readyMadeImageUrl) {
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, W, H);
    const bgImg = await loadImageReliable(tpl.readyMadeImageUrl);
    if (bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
      const containScale = Math.min(W / bgImg.naturalWidth, H / bgImg.naturalHeight);
      const drawW = bgImg.naturalWidth * containScale;
      const drawH = bgImg.naturalHeight * containScale;
      const drawX = (W - drawW) / 2;
      const drawY = (H - drawH) / 2;
      ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
    }
  } else {
    ctx.fillStyle = tpl.backgroundColor || "#3d5c3d";
    ctx.fillRect(0, 0, W, H);

    // Top headline & category pills
    const topLabel = (tpl.headlineText || headline || "I WILL BE THERE!").toUpperCase();
    ctx.font = "900 24px system-ui, -apple-system, sans-serif";
    const topLabelW = Math.min(W * 0.55, ctx.measureText(topLabel).width + 64);
    drawRoundedRectPath(ctx, 64, 64, topLabelW, 56, 28);
    ctx.fillStyle = "#fdba74";
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(topLabel, 64 + topLabelW / 2, 92, topLabelW - 32);

    const catLabel = (eventCategory || "EVENT").toUpperCase();
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    const catW = Math.min(W * 0.35, ctx.measureText(catLabel).width + 48);
    drawRoundedRectPath(ctx, W - 64 - catW, 68, catW, 48, 24);
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(catLabel, W - 64 - catW / 2, 92, catW - 24);

    // Event footer card
    if (tpl.showEventFooter) {
      const footerH = 156;
      const footerY = H - 64 - footerH;
      drawRoundedRectPath(ctx, 64, footerY, W - 128, footerH, 24);
      ctx.fillStyle = "rgba(2, 6, 23, 0.82)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "900 36px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(eventTitle, 96, footerY + 54, W - 192);

      ctx.fillStyle = "#ffedd5";
      ctx.font = "600 24px system-ui, -apple-system, sans-serif";
      ctx.fillText(`${formattedDate}  •  ${locationLabel}`, 96, footerY + 108, W - 192);
    }
  }

  // 2. Participant Photo Slot
  const slot = tpl.photoSlot;
  ctx.save();
  drawRoundedRectPath(ctx, slot.x, slot.y, slot.width, slot.height, slot.borderRadius);
  ctx.clip();

  if (photoDataUrl) {
    const userImg = await loadImageReliable(photoDataUrl);
    if (userImg.naturalWidth > 0 && userImg.naturalHeight > 0) {
      const coverScale = Math.max(
        slot.width / userImg.naturalWidth,
        slot.height / userImg.naturalHeight
      );
      const drawW = userImg.naturalWidth * coverScale * zoom;
      const drawH = userImg.naturalHeight * coverScale * zoom;
      const drawX = slot.x + (slot.width - drawW) / 2 + offsetX;
      const drawY = slot.y + (slot.height - drawH) / 2 + offsetY;
      ctx.drawImage(userImg, drawX, drawY, drawW, drawH);
    }
  } else {
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.fillRect(slot.x, slot.y, slot.width, slot.height);
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.font = "900 24px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("YOUR PHOTO HERE", slot.x + slot.width / 2, slot.y + slot.height / 2, slot.width - 32);
  }
  ctx.restore();

  if (slot.borderWidth > 0) {
    ctx.save();
    drawRoundedRectPath(ctx, slot.x, slot.y, slot.width, slot.height, slot.borderRadius);
    ctx.strokeStyle = slot.borderColor || "#ffffff";
    ctx.lineWidth = slot.borderWidth;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Participant Name Slot
  const nameSlot = tpl.nameSlot;
  if (nameSlot.enabled) {
    ctx.save();
    drawRoundedRectPath(
      ctx,
      nameSlot.x,
      nameSlot.y,
      nameSlot.width,
      nameSlot.height,
      nameSlot.borderRadius
    );
    ctx.fillStyle = nameSlot.backgroundColor || "rgba(15, 23, 42, 0.78)";
    ctx.fill();

    const displayName = participantName.trim() || "Your Name";
    ctx.fillStyle = nameSlot.color || "#ffffff";
    ctx.font = `900 ${nameSlot.fontSize || 34}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign =
      nameSlot.align === "left" ? "left" : nameSlot.align === "right" ? "right" : "center";
    ctx.textBaseline = "middle";

    const pad = 24;
    const textX =
      nameSlot.align === "left"
        ? nameSlot.x + pad
        : nameSlot.align === "right"
        ? nameSlot.x + nameSlot.width - pad
        : nameSlot.x + nameSlot.width / 2;

    drawWrappedText(
      ctx,
      displayName,
      textX,
      nameSlot.y + nameSlot.height / 2,
      Math.max(40, nameSlot.width - pad * 2),
      (nameSlot.fontSize || 34) * 1.15,
      2
    );
    ctx.restore();
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Failed to encode PNG blob"));
        }
      },
      "image/png",
      1
    );
  });
}
