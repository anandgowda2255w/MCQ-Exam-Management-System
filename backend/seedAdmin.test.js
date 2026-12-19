import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import { seedAdmin } from "./config/seedAdmin.js";

test("bootstrap requires an initial secret and logs no credential", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  let record;
  const users = { exists: async () => Boolean(record), create: async (user) => { record = user; } };
  await assert.rejects(seedAdmin(users), /Set ADMIN_PASSWORD/);
  assert.equal(record, undefined);
  await seedAdmin(users, "initial-test-secret");
  assert.ok(await bcrypt.compare("initial-test-secret", record.password));
  await seedAdmin(users);
  assert.deepEqual(log.mock.calls.map(call => call.arguments), [["Admin account created."]]);
});
