import assert from "node:assert/strict";
import test from "node:test";
import { rethrowListingWriteError } from "../lib/listingErrors.js";

test("listing limit database errors survive Drizzle error wrapping", () => {
  const driverError = Object.assign(new Error("database rejection"), { constraint: "items_active_category_limit" });
  const wrapped = new Error("Failed query", { cause: driverError });
  assert.throws(() => rethrowListingWriteError(wrapped), /Free listing limit reached/);
});

test("unrelated database errors retain their original identity", () => {
  const error = new Error("Connection failed");
  assert.throws(() => rethrowListingWriteError(error), candidate => candidate === error);
});
