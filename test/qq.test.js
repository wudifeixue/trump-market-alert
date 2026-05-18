import test from "node:test";
import assert from "node:assert/strict";
import { formatQQMessage, sendQQGroupMessage } from "../src/qq.js";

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
      post_cn: "特朗普称将对中国半导体相关商品加征关税。",
    },
  );

  assert.match(message, /关税 < 半导体/);
  assert.match(message, /SPY, NVDA/);
  assert.match(message, /特朗普称将对中国半导体相关商品加征关税。/);
  assert.doesNotMatch(message, /Tariffs < China & semis/);
  assert.doesNotMatch(message, /<b>/);
});

test("sendQQGroupMessage includes configured at user ids", async () => {
  const originalFetch = globalThis.fetch;
  let requestBody;
  globalThis.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return {
      ok: true,
      text: async () => JSON.stringify({ ok: true }),
    };
  };

  try {
    await sendQQGroupMessage(
      {
        apiUrl: "http://example.com/send",
        groupId: "123456789",
        userIds: [111111, 222222],
        key: "secret",
      },
      "测试",
    );
    assert.deepEqual(requestBody, {
      groupId: 123456789,
      userIds: [111111, 222222],
      key: "secret",
      message: "测试",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("formatQQMessage does not include source URLs", () => {
  const message = formatQQMessage(
    {
      postedAt: "2026-05-18T01:31:20.000Z",
      text: "Tariffs < China & semis",
      url: "https://example.com/post?id=1&x=2",
    },
    {
      alert_title_cn: "测试",
      urgency: 8,
      confidence: 0.7,
      affected_assets: [],
      thesis_cn: "测试解读",
      risk_notes_cn: "",
      post_cn: "中文转述。",
    },
  );

  assert.doesNotMatch(message, /https?:\/\//);
  assert.doesNotMatch(message, /查看原帖/);
});
