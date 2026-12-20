const assert = require("node:assert/strict")
const { test } = require("node:test")

function importHarness(stays, confirmed) {
  const confirmations = []
  const imported = []
  const persisted = [...stays]
  return {
    confirmations, imported, persisted,
    async importCsv(csv) {
      const { importCsv } = await import("../src/csv.js")
      return importCsv(csv, persisted, (message) => {
        confirmations.push(message)
        return confirmed
      }, async (records) => {
        imported.push(...records)
        persisted.push(...records)
      })
    }
  }
}

const savedStay = {
  id: 1,
  country: "Germany",
  startDate: "2026-01-01",
  endDate: "2026-01-10",
  notes: "Saved stay"
};

const savedOverlapCsv = [
  "country,start_date,end_date,notes",
  "Japan,2026-01-05,2026-01-12,Overlaps saved stay",
  "Canada,2026-02-01,2026-02-03,Separate stay"
].join("\n");

test("canceling an overlap with a saved stay leaves the data unchanged", async () => {
  const harness = importHarness([savedStay], false);

  await harness.importCsv(savedOverlapCsv);

  assert.equal(harness.confirmations.length, 1);
  assert.match(harness.confirmations[0], /Germany/);
  assert.equal(harness.imported.length, 0);
  assert.deepEqual(harness.persisted, [savedStay]);
});

test("confirming an overlap with a saved stay imports the full batch", async () => {
  const harness = importHarness([savedStay], true);

  await harness.importCsv(savedOverlapCsv);

  assert.equal(harness.confirmations.length, 1);
  assert.equal(harness.imported.length, 2);
  assert.deepEqual(harness.imported.map((record) => record.country), ["Japan", "Canada"]);
  assert.equal(harness.persisted.length, 3);
});

const importedOverlapCsv = [
  "country,start_date,end_date,notes",
  "France,2026-03-01,2026-03-10,First imported stay",
  "Italy,2026-03-05,2026-03-08,Overlapping imported stay",
  "Spain,2026-04-01,2026-04-03,Separate stay"
].join("\n");

test("canceling overlaps between imported rows leaves the data unchanged", async () => {
  const harness = importHarness([], false);

  await harness.importCsv(importedOverlapCsv);

  assert.equal(harness.confirmations.length, 1);
  assert.match(harness.confirmations[0], /France/);
  assert.equal(harness.imported.length, 0);
  assert.deepEqual(harness.persisted, []);
});

test("confirming overlaps between imported rows imports the full batch", async () => {
  const harness = importHarness([], true);

  await harness.importCsv(importedOverlapCsv);

  assert.equal(harness.confirmations.length, 1);
  assert.equal(harness.imported.length, 3);
  assert.deepEqual(harness.imported.map((record) => record.country), ["France", "Italy", "Spain"]);
  assert.equal(harness.persisted.length, 3);
});

test("import skips invalid end dates without turning them into ongoing stays", async () => {
  const harness = importHarness([], true)
  const result = await harness.importCsv("Japan,2026-01-01,2026-02-29\nCanada,2026-01-02,,")
  assert.equal(result, "Imported 1 row, skipped 1.")
  assert.deepEqual(harness.imported.map((stay) => stay.country), ["Canada"])
})

test("CSV round trips quotes and commas and skips duplicate rows", async () => {
  const { exportCsv } = await import("../src/csv.js")
  const harness = importHarness([], true)
  const stay = { ...savedStay, notes: 'Airport, "Terminal 2"' }
  await harness.importCsv(exportCsv([stay, stay]))
  assert.equal(harness.imported.length, 1)
  assert.equal(harness.imported[0].notes, stay.notes)
  assert.equal(harness.confirmations.length, 0)
})
