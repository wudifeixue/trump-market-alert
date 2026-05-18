export async function sendTelegramAlert({ botToken, chatId }, message) {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: message,
      parse_mode: "HTML",
      disable_web_page_preview: false,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.ok === false) {
    throw new Error(`Telegram sendMessage failed: ${response.status} ${JSON.stringify(payload)}`);
  }

  return payload;
}

export function formatTelegramMessage(post, analysis) {
  const assets = analysis.affected_assets.length > 0 ? analysis.affected_assets.join(", ") : "未明确";
  const postedAt = post.postedAt ? new Date(post.postedAt).toLocaleString("zh-CN", { timeZone: "America/New_York" }) : "未知";

  return [
    `🚨 <b>${escapeHtml(analysis.alert_title_cn)}</b>`,
    "",
    `<b>紧急度:</b> ${analysis.urgency}/10`,
    `<b>置信度:</b> ${Math.round(analysis.confidence * 100)}%`,
    `<b>影响标的/板块:</b> ${escapeHtml(assets)}`,
    `<b>发布时间:</b> ${escapeHtml(postedAt)} ET`,
    "",
    `<b>GPT 解读:</b> ${escapeHtml(analysis.thesis_cn)}`,
    analysis.risk_notes_cn ? `<b>注意:</b> ${escapeHtml(analysis.risk_notes_cn)}` : "",
    "",
    `<b>特朗普发言中文转述:</b> ${escapeHtml(truncate(analysis.post_cn || "未能生成中文转述", 900))}`,
    post.url ? `\n<a href="${escapeHtml(post.url)}">查看原帖</a>` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function truncate(value, max) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}
