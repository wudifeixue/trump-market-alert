const SYSTEM_PROMPT = `
You are a fast financial-news triage analyst for US equities.
Your job is not to recommend a trade. Your job is to decide whether a public Trump post is likely to be immediately useful and urgent for a US-stock-market watcher.

Alert only for concrete, time-sensitive market-moving content, such as:
- tariffs, sanctions, trade deals, export controls, China policy
- war, ceasefire, major geopolitical escalation/de-escalation
- energy/oil/gas policy, drilling, SPR, pipelines, OPEC-related comments
- company-specific threats, approvals, contracts, lawsuits, procurement, antitrust
- Fed, Treasury, taxes, stimulus, shutdown, debt ceiling, crypto regulation
- sector-specific regulation with obvious listed-stock impact

Do not alert for campaign insults, endorsements, generic slogans, stale reposts, vague praise, culture-war commentary, or content with no clear US equity impact.

Return only valid JSON. Do not wrap it in markdown.
`;

export function createAnalyzer({ apiKey, responsesUrl, model, maxOutputTokens, retryCount, retryBaseMs }) {
  return async function analyzePost(post) {
    const body = JSON.stringify(buildAnalysisRequest({ model, maxOutputTokens, post }));
    let lastError;

    for (let attempt = 0; attempt <= retryCount; attempt += 1) {
      const response = await fetch(responsesUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body,
      });

      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        return normalizeAnalysis(parseJson(extractOutputText(payload)));
      }

      lastError = createAzureError(response, payload);
      if (response.status !== 429 || attempt >= retryCount) {
        throw lastError;
      }

      await sleep(retryDelayMs(response, retryBaseMs, attempt));
    }

    throw lastError;
  };
}

export function buildAnalysisRequest({ model, maxOutputTokens, post }) {
  return {
    model,
    max_output_tokens: maxOutputTokens,
    input: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: JSON.stringify({
          task: "Classify this post for urgent US-stock-market alerting.",
          output_schema: {
            should_alert: "boolean",
            market_related: "boolean",
            useful: "boolean",
            urgent: "boolean",
            urgency: "integer 1-10",
            confidence: "number 0-1",
            affected_assets: "array of tickers, sectors, commodities, or indexes",
            thesis_cn: "short Chinese explanation",
            alert_title_cn: "short Chinese alert title",
            risk_notes_cn: "short Chinese caveats",
            post_cn: "Chinese translation or concise Chinese paraphrase of the post",
          },
          post: {
            platform: post.platform,
            author: `${post.authorName} ${post.authorHandle}`,
            posted_at: post.postedAt,
            url: post.url,
            text: post.text,
          },
        }),
      },
    ],
  };
}

function extractOutputText(payload) {
  if (typeof payload.output_text === "string") return payload.output_text;
  if (typeof payload.text === "string") return payload.text;

  const chunks = [];
  for (const item of payload.output || []) {
    for (const content of item.content || []) {
      if (typeof content.text === "string") chunks.push(content.text);
      if (typeof content === "string") chunks.push(content);
    }
  }
  for (const choice of payload.choices || []) {
    if (typeof choice.message?.content === "string") chunks.push(choice.message.content);
    if (typeof choice.text === "string") chunks.push(choice.text);
  }

  const text = chunks.join("\n").trim();
  if (!text) throw new Error(`Azure OpenAI response did not include output text: ${JSON.stringify(payload)}`);
  return text;
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error(`Azure OpenAI did not return JSON: ${text}`);
    return JSON.parse(match[0]);
  }
}

function createAzureError(response, payload) {
  const error = new Error(
    `Azure OpenAI Responses API failed: ${response.status} ${JSON.stringify(payload)}`,
  );
  error.status = response.status;
  error.payload = payload;
  return error;
}

export function isContentFilterError(error) {
  return error?.payload?.error?.code === "content_filter";
}

function retryDelayMs(response, retryBaseMs, attempt) {
  const retryAfter = response.headers.get("retry-after");
  const retryAfterMs = Number(retryAfter) * 1000;
  if (Number.isFinite(retryAfterMs) && retryAfterMs > 0) return retryAfterMs;
  return retryBaseMs * 2 ** attempt;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeAnalysis(value) {
  return {
    should_alert: Boolean(value.should_alert),
    market_related: Boolean(value.market_related),
    useful: Boolean(value.useful),
    urgent: Boolean(value.urgent),
    urgency: clampInt(value.urgency, 1, 10),
    confidence: clampNumber(value.confidence, 0, 1),
    affected_assets: Array.isArray(value.affected_assets) ? value.affected_assets.map(String).slice(0, 12) : [],
    thesis_cn: String(value.thesis_cn || "").trim(),
    alert_title_cn: String(value.alert_title_cn || "特朗普市场相关发言").trim(),
    risk_notes_cn: String(value.risk_notes_cn || "").trim(),
    post_cn: String(value.post_cn || "").trim(),
  };
}

function clampInt(value, min, max) {
  const parsed = Math.round(Number(value));
  if (!Number.isFinite(parsed)) return min;
  return Math.min(max, Math.max(min, parsed));
}

function clampNumber(value, min, max) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return min;
  return Math.min(max, Math.max(min, parsed));
}
