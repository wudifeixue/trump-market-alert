import test from "node:test";
import assert from "node:assert/strict";
import { isContentFilterError } from "../src/analyzer.js";

test("isContentFilterError detects Azure content filter payloads", () => {
  assert.equal(
    isContentFilterError({
      payload: {
        error: {
          code: "content_filter",
        },
      },
    }),
    true,
  );

  assert.equal(isContentFilterError({ status: 429 }), false);
});
