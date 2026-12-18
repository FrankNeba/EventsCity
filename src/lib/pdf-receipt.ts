import QRCode from "qrcode";

function escapePdfText(str: string): string {
  return str
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function buildQrPdfRects(token: string, originX: number, originY: number, boxSize: number): string {
  const qr = QRCode.create(token, { errorCorrectionLevel: "M" });
  const count = qr.modules.size;
  const cell = boxSize / count;
  const cmds: string[] = [
    "q",
    "1 1 1 rg",
    `${(originX - 8).toFixed(2)} ${(originY - 8).toFixed(2)} ${(boxSize + 16).toFixed(2)} ${(boxSize + 16).toFixed(2)} re f`,
    "0.06 0.09 0.16 rg",
  ];

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.modules.get(r, c)) {
        const x = originX + c * cell;
        const y = originY + (count - 1 - r) * cell;
        cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${cell.toFixed(2)} ${cell.toFixed(2)} re f`);
      }
    }
  }
  cmds.push("Q");
  return cmds.join("\n");
}

export function downloadRegistrationPdfReceipt(params: {
  eventTitle: string;
  eventDate: string;
  eventLocation: string;
  organizerName: string;
  guestName: string;
  guestEmail: string;
  referenceCode: string;
  ticketToken: string;
  ticketCount: number;
  status: string;
}) {
  const lines = [
    { text: "EVENTSCITY - EVENT TICKET & RECEIPT", size: 18, y: 745, bold: true },
    { text: "Official Event Attendance Pass & Confirmation", size: 11, y: 724, bold: false },
    { text: "----------------------------------------------------------------------", size: 10, y: 706, bold: false },
    { text: `Event: ${params.eventTitle}`, size: 13, y: 682, bold: true },
    { text: `Date: ${params.eventDate}`, size: 11, y: 662, bold: false },
    { text: `Location: ${params.eventLocation}`, size: 11, y: 644, bold: false },
    { text: `Organizer: ${params.organizerName}`, size: 11, y: 626, bold: false },
    { text: "----------------------------------------------------------------------", size: 10, y: 606, bold: false },
    { text: `Attendee Name: ${params.guestName}`, size: 12, y: 582, bold: true },
    { text: `Email: ${params.guestEmail}`, size: 11, y: 564, bold: false },
    { text: `Passes: ${params.ticketCount}`, size: 11, y: 546, bold: false },
    { text: `Status: ${params.status}`, size: 11, y: 528, bold: true },
    { text: `Reference Code: ${params.referenceCode}`, size: 12, y: 504, bold: true },
    { text: `Ticket Token: ${params.ticketToken}`, size: 10, y: 486, bold: false },
    { text: "----------------------------------------------------------------------", size: 10, y: 466, bold: false },
    { text: "SCAN THIS LARGE QR CODE AT THE CHECK-IN GATE", size: 12, y: 440, bold: true },
    { text: `Issued: ${new Date().toUTCString()}`, size: 9, y: 92, bold: false },
    { text: "Powered by EventsCity", size: 10, y: 74, bold: true },
  ];

  const textStream = lines
    .map(
      (l) =>
        `BT /${l.bold ? "F2" : "F1"} ${l.size} Tf 54 ${l.y} Td (${escapePdfText(
          l.text
        )}) Tj ET`
    )
    .join("\n");

  const qrStream = buildQrPdfRects(params.ticketToken, 186, 150, 240);
  const streamContent = `${qrStream}\n${textStream}`;

  const objects: string[] = [];
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
  objects.push(
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n"
  );
  objects.push(
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`
  );
  objects.push(
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
  );
  objects.push(
    "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n"
  );

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${params.referenceCode}-ticket.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
