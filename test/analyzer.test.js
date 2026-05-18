import test from "node:test";
import assert from "node:assert/strict";
import { buildAnalysisRequest } from "../src/analyzer.js";

test("buildAnalysisRequest uses Azure Responses input payload", () => {
  const request = buildAnalysisRequest({
    model: "gpt-5.5",
    maxOutputTokens: 1024,
    post: {
      platform: "truth-social",
      authorName: "Donald J. Trump",
      authorHandle: "@realDonaldTrump",
      postedAt: "2026-05-18T01:00:00.000Z",
      url: "https://truthsocial.com/example",
      text: "Tariffs on chips",
    },
  });

  assert.equal(request.model, "gpt-5.5");
  assert.equal(request.max_output_tokens, 1024);
  assert.ok(Array.isArray(request.input));
  assert.equal("messages" in request, false);
  assert.equal("max_completion_tokens" in request, false);
  assert.match(request.input[1].content, /Tariffs on chips/);
});
