import test from "node:test";
import assert from "node:assert/strict";
import { fetchTrumpFeedPosts } from "../src/sources/theTrumpFeed.js";

test("fetchTrumpFeedPosts normalizes and filters platforms", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      posts: [
        {
          id: 1,
          platform: "truth-social",
          sourceUrl: "https://truthsocial.com/post/1",
          authorName: "Donald J. Trump",
          authorHandle: "@realDonaldTrump",
          contentText: "RT @realDonaldTrumpTariffs on chips",
          postedAt: "2026-05-18T01:00:00.000Z",
        },
        {
          id: 2,
          platform: "potus-x",
          contentText: "White House repost",
          postedAt: "2026-05-18T02:00:00.000Z",
        },
      ],
    }),
  });

  try {
    const posts = await fetchTrumpFeedPosts(
      { apiUrl: "https://example.com/api/posts", platforms: ["truth-social"], limit: 5 },
      { debug() {} },
    );
    assert.equal(posts.length, 1);
    assert.equal(posts[0].id, "truth-social:https://truthsocial.com/post/1");
    assert.equal(posts[0].text, "Tariffs on chips");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
