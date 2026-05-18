import test from "node:test";
import assert from "node:assert/strict";
import { formatQQMessage } from "../src/qq.js";

test("formatQQMessage produces plain group alert text", () => {
  const message = formatQQMessage(
    {
      postedAt: "2026-05-18T01:31:20.000Z",
      text: "Tariffs < China & semis",
      url: "https://example.com/post?id=1&x=2",
    },
    {
      alert_title_cn: "关税 < 半导体",
      urgency: 9,
      confidence: 0.82,
      affected_assets: ["SPY", "NVDA"],
      thesis_cn: "可能影响进口成本 & 半导体估值",
      risk_notes_cn: "",
    },
  );

  assert.match(message, /关税 < 半导体/);
  assert.match(message, /SPY, NVDA/);
  assert.match(message, /Tariffs < China & semis/);
  assert.doesNotMatch(message, /<b>/);
});
