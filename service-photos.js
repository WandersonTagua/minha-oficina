const { createHash } = require("node:crypto");

function isServicePhotoReference(value) {
  return typeof value === "string" && /^photo:[a-f0-9]{64}$/.test(value);
}

function mapServicePhotos(services, mapPhoto) {
  return (services || []).map((service) => {
    const replace = (value) => typeof value === "string" && value ? mapPhoto(service.id, value) : value;
    const next = { ...service };
    for (const field of ["platePhoto", "dashboardPhoto"]) {
      if (field in service) next[field] = replace(service[field]);
    }
    if (service.acceptance && "dashboardPhoto" in service.acceptance) {
      next.acceptance = { ...service.acceptance, dashboardPhoto: replace(service.acceptance.dashboardPhoto) };
    }
    if (Array.isArray(service.mechanicUpdates)) {
      next.mechanicUpdates = service.mechanicUpdates.map((update) => "photo" in update
        ? { ...update, photo: replace(update.photo) } : update);
    }
    return next;
  });
}

function photoKey(serviceId, reference) {
  return JSON.stringify([serviceId, reference]);
}

function separateServicePhotos(services) {
  const photos = new Map();
  const references = new Map();
  const records = mapServicePhotos(services, (serviceId, value) => {
    if (typeof serviceId !== "string" || !serviceId) return value;
    let reference = value;
    if (/^data:image\//i.test(value)) {
      reference = `photo:${createHash("sha256").update(value).digest("hex")}`;
      photos.set(photoKey(serviceId, reference), { service_id: serviceId, reference, data_url: value });
    }
    if (isServicePhotoReference(reference)) {
      references.set(photoKey(serviceId, reference), { service_id: serviceId, reference });
    }
    return reference;
  });
  return { records, photos: [...photos.values()], references };
}

module.exports = { isServicePhotoReference, mapServicePhotos, photoKey, separateServicePhotos };
