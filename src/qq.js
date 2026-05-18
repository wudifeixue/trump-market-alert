export async function sendQQGroupMessage({ apiUrl, groupId, key, userIds = [] }, message) {
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      groupId: normalizeGroupId(groupId),
      ...(userIds.length > 0 ? { userIds } : {}),
      key,
      message,
    }),
  });

  const text = await response.text();
  let payload = {};
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = { raw: text };
  }

  if (!response.ok) {
    throw new Error(`QQ group message failed: ${response.status} ${JSON.stringify(payload)}`);
  }

  return payload;
}

export function formatQQMessage(post, analysis) {
  const assets = analysis.affected_assets.length > 0 ? analysis.affected_assets.join(", ") : "未明确";
  const postedAt = post.postedAt
    ? new Date(post.postedAt).toLocaleString("zh-CN", { timeZone: "America/New_York" })
    : "未知";

  return [
    `🚨 ${analysis.alert_title_cn}`,
    "",
    `紧急度: ${analysis.urgency}/10`,
    `置信度: ${Math.round(analysis.confidence * 100)}%`,
    `影响标的/板块: ${assets}`,
    `发布时间: ${postedAt} ET`,
    "",
    `GPT 解读: ${analysis.thesis_cn}`,
    analysis.risk_notes_cn ? `注意: ${analysis.risk_notes_cn}` : "",
    "",
    `特朗普发言中文转述: ${truncate(analysis.post_cn || "未能生成中文转述", 900)}`,
    post.url ? `查看原帖: ${post.url}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function normalizeGroupId(groupId) {
  const parsed = Number(groupId);
  return Number.isSafeInteger(parsed) ? parsed : groupId;
}

function truncate(value, max) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}
