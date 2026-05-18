export async function fetchTrumpFeedPosts({ apiUrl, platforms, limit }, logger) {
  const url = new URL(apiUrl);
  url.searchParams.set("limit", String(limit));

  const response = await fetch(url, {
    headers: {
      accept: "application/json",
      "user-agent": "trump-market-alert/0.1 (+local personal alerting tool)",
    },
  });

  if (!response.ok) {
    throw new Error(`The Trump Feed request failed: ${response.status} ${response.statusText}`);
  }

  const payload = await response.json();
  const posts = Array.isArray(payload.posts) ? payload.posts : [];
  const allowed = new Set(platforms);

  logger.debug(`Fetched ${posts.length} posts from ${url.toString()}`);

  return posts
    .filter((post) => allowed.has(post.platform))
    .map((post) => ({
      id: `${post.platform}:${post.sourceUrl || post.id}`,
      platform: post.platform,
      authorName: post.authorName || "Donald J. Trump",
      authorHandle: post.authorHandle || "@realDonaldTrump",
      text: cleanupText(post.contentText || post.excerpt || ""),
      url: post.sourceUrl || "",
      postedAt: post.postedAt || null,
      raw: post,
    }))
    .filter((post) => post.text)
    .sort((a, b) => new Date(a.postedAt || 0) - new Date(b.postedAt || 0));
}

function cleanupText(text) {
  return text
    .replace(/^RT\s+@realDonaldTrump/i, "")
    .replace(/^RT\s+@WhiteHouse:/i, "")
    .replace(/\s+/g, " ")
    .trim();
}
