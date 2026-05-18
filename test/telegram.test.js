import test from "node:test";
import assert from "node:assert/strict";
import { formatTelegramMessage } from "../src/telegram.js";

test("formatTelegramMessage escapes HTML and includes key fields", () => {
  const message = formatTelegramMessage(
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
      post_cn: "特朗普称将对中国半导体相关商品加征关税。",
    },
  );

  assert.match(message, /关税 &lt; 半导体/);
  assert.match(message, /SPY, NVDA/);
  assert.match(message, /特朗普称将对中国半导体相关商品加征关税。/);
  assert.doesNotMatch(message, /Tariffs &lt; China &amp; semis/);
  assert.match(message, /置信度/);
});
