const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const test = require("node:test");
const { isServicePhotoReference, separateServicePhotos, mapServicePhotos, photoKey } = require("../service-photos");

test("separa as fotos por ordem, sem duplicar a mesma imagem do painel", () => {
  const photo = "data:image/png;base64,AA==";
  const services = ["ordem-1", "ordem-2"].map((id) => ({
    id, platePhoto: photo, dashboardPhoto: photo,
    acceptance: { dashboardPhoto: photo, mileage: "100" },
    mechanicUpdates: [{ observation: "Teste", photo }, { observation: "Sem foto" }],
  }));
  const reference = `photo:${createHash("sha256").update(photo).digest("hex")}`;
  const { records, photos, references } = separateServicePhotos(services);
  assert.ok(isServicePhotoReference(reference));
  assert.equal(records[0].dashboardPhoto, reference);
  assert.equal(records[0].acceptance.dashboardPhoto, reference);
  assert.equal(records[0].mechanicUpdates[0].photo, reference);
  assert.equal(records[0].mechanicUpdates[1].photo, undefined);
  assert.equal(services[0].dashboardPhoto, photo);
  assert.equal(photos.length, 2);
  assert.equal(references.size, 2);
  assert.equal(separateServicePhotos(records).photos.length, 0);
  const normalized = new Map(photos.map((item) => [photoKey(item.service_id, item.reference), item.data_url]));
  assert.deepEqual(mapServicePhotos(records, (id, key) => normalized.get(photoKey(id, key))), services);
});
