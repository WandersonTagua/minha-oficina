const PDFDocument = require("pdfkit");
const sharp = require("sharp");

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});
const ink = "#182439";
const muted = "#4D5D75";
const accent = "#1556A0";
const line = "#DCE4F0";

function formatDate(value) {
  const date = new Date(value || "");
  return Number.isNaN(date.getTime()) ? "" : dateTime.format(date);
}

function formatAmount(cents) {
  return Number.isSafeInteger(cents) ? currency.format(cents / 100) : "Não informado";
}

async function preparePhoto(source) {
  const match = /^data:image\/(?:jpe?g|png|webp);base64,([a-z0-9+/=]+)$/i.exec(source);
  if (!match) return null;
  try {
    return await sharp(Buffer.from(match[1], "base64"), { limitInputPixels: 25_000_000 })
      .autoOrient()
      .resize(1000, 1000, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 84 })
      .toBuffer();
  } catch {
    return null;
  }
}

async function renderServicePdf(service) {
  const acceptance = service.acceptance || {};
  const photos = await Promise.all([
    ["Foto da placa", service.platePhoto],
    ["Foto do painel", acceptance.dashboardPhoto || service.dashboardPhoto],
  ].filter(([, source]) => source).map(async ([label, source]) => [label, await preparePhoto(source)]));

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 42, right: 42, bottom: 46, left: 42 },
      bufferPages: true,
      info: { Title: "Ordem de serviço", Author: "Minha Oficina" },
    });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const reserve = (height) => {
      if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
    };
    const heading = (label) => {
      reserve(45);
      doc.font("Helvetica-Bold").fontSize(13).fillColor(ink).text(label, left, doc.y);
      doc.moveDown(0.55);
    };
    const field = (label, value) => {
      if (!value) return;
      doc.font("Helvetica").fontSize(10).fillColor(muted).text(`${label}: ${value}`, left, doc.y);
    };

    doc.font("Helvetica-Bold").fontSize(11).fillColor(accent).text("MINHA OFICINA");
    doc.moveDown(0.55);
    doc.fontSize(27).fillColor(ink).text("Ordem de serviço");
    doc.font("Helvetica").fontSize(10).fillColor(muted).text("Serviço finalizado");
    doc.moveDown(1.5);
    field("Oficina", service.organizationName);
    field("Cliente", service.customerName || acceptance.vehicleOwnerName);
    field("Mecânico", service.mechanicName);
    field("Início", formatDate(service.acceptedAt || service.createdAt));
    field("Conclusão", formatDate(service.finishedAt));
    doc.moveDown(1);

    heading("Veículo");
    const vehicle = acceptance.vehicle || service.vehicle || {};
    field("Placa", service.plate || acceptance.plate);
    field("Identificação", [vehicle.brand, vehicle.model, vehicle.year, vehicle.color].filter(Boolean).join(" · "));
    field("Quilometragem", service.mileage ? `${service.mileage} km` : "");
    field("Proprietário", acceptance.vehicleOwnerName);
    doc.moveDown(1);

    heading("Serviços realizados");
    const items = service.serviceItems?.length ? service.serviceItems : [
      { description: service.title, amountCents: service.chargedAmountCents },
    ];
    const amountWidth = 105;
    for (const item of items) {
      const description = item.description || "Serviço";
      doc.font("Helvetica").fontSize(11);
      const descriptionWidth = width - amountWidth - 12;
      const height = Math.max(16, doc.heightOfString(description, { width: descriptionWidth })) + 12;
      reserve(height);
      const top = doc.y;
      doc.fillColor(ink).text(description, left, top, { width: descriptionWidth });
      doc.text(formatAmount(item.amountCents), left + width - amountWidth, top, { width: amountWidth, align: "right" });
      doc.moveTo(left, top + height - 5).lineTo(left + width, top + height - 5).strokeColor(line).stroke();
      doc.y = top + height;
    }
    reserve(42);
    const totalTop = doc.y + 4;
    doc.roundedRect(left, totalTop, width, 34, 6).fill("#EDF4FF");
    doc.font("Helvetica-Bold").fontSize(12).fillColor(ink).text("Total cobrado", left + 11, totalTop + 10);
    doc.fillColor(accent).text(formatAmount(service.chargedAmountCents), left + width - amountWidth - 11, totalTop + 10,
      { width: amountWidth, align: "right" });
    doc.x = left;
    doc.y = totalTop + 48;

    const observations = [service.notes, ...(service.mechanicUpdates || []).map((update) => update.observation)].filter(Boolean);
    if (observations.length) {
      heading("Observações");
      for (const observation of observations) {
        doc.font("Helvetica").fontSize(10).fillColor(muted).text(observation);
        doc.moveDown(0.45);
      }
      doc.moveDown(0.65);
    }

    if (photos.length) {
      const photoHeight = 146;
      reserve(photoHeight + 60);
      heading("Fotos do atendimento");
      const top = doc.y;
      const photoWidth = (width - 12) / 2;
      for (const [index, [label, image]] of photos.entries()) {
        const x = left + index * (photoWidth + 12);
        doc.font("Helvetica-Bold").fontSize(10).fillColor(ink).text(label, x, top);
        if (image) doc.image(image, x, top + 15, { fit: [photoWidth, photoHeight], valign: "top" });
        else doc.font("Helvetica").fillColor(muted).text("Foto indisponível neste PDF.", x, top + 17, { width: photoWidth });
      }
    }

    const { start, count } = doc.bufferedPageRange();
    for (let index = start; index < start + count; index += 1) {
      doc.switchToPage(index);
      const footer = doc.page.height - 30;
      doc.font("Helvetica").fontSize(9).fillColor(muted).text("Minha Oficina", left, footer, { lineBreak: false });
      const pageNumber = `${index + 1} / ${count}`;
      doc.text(pageNumber, left + width - doc.widthOfString(pageNumber), footer, { lineBreak: false });
    }
    doc.end();
  });
}

module.exports = { renderServicePdf };
