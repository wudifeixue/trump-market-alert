import { existsSync, readFileSync } from "node:fs";

loadDotEnv();

function boolEnv(name, fallback = false) {
  const raw = process.env[name];
  if (raw == null || raw === "") return fallback;
  return ["1", "true", "yes", "y", "on"].includes(raw.toLowerCase());
}

function numberEnv(name, fallback, { min, max } = {}) {
  const raw = process.env[name];
  const parsed = raw == null || raw === "" ? fallback : Number(raw);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${name} must be a number`);
  }
  if (min != null && parsed < min) {
    throw new Error(`${name} must be >= ${min}`);
  }
  if (max != null && parsed > max) {
    throw new Error(`${name} must be <= ${max}`);
  }
  return parsed;
}

function csvEnv(name, fallback) {
  const raw = process.env[name];
  return (raw == null || raw === "" ? fallback : raw)
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function intCsvEnv(name, fallback = "") {
  return csvEnv(name, fallback).map((value) => {
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) ? parsed : value;
  });
}

function requireEnv(name, { dryRun = false } = {}) {
  const value = process.env[name];
  if (!value && !dryRun) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value || "";
}

export function loadConfig(argv = process.argv.slice(2)) {
  const dryRun = boolEnv("DRY_RUN", false);
  const once = argv.includes("--once");
  const backfillFlag = argv.includes("--backfill");
  const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN || "";
  const telegramChatId = process.env.TELEGRAM_CHAT_ID || "";
  const qqApiUrl = process.env.QQ_API_URL || "";
  const qqGroupId = process.env.QQ_GROUP_ID || "";
  const qqKey = process.env.QQ_KEY || "";
  const telegramEnabled = boolEnv(
    "TELEGRAM_ENABLED",
    Boolean(telegramBotToken && telegramChatId),
  );
  const qqEnabled = boolEnv("QQ_ENABLED", Boolean(qqApiUrl && qqGroupId && qqKey));

  if (!dryRun && !telegramEnabled && !qqEnabled) {
    throw new Error("Configure at least one alert channel: Telegram or QQ");
  }

  return {
    once,
    dryRun,
    backfillOnStart: backfillFlag || boolEnv("BACKFILL_ON_START", false),
    azureOpenAI: {
      apiKey: requireEnv("AZURE_API_KEY", { dryRun: false }),
      responsesUrl:
        process.env.AZURE_OPENAI_RESPONSES_URL ||
        buildAzureResponsesUrl({
          endpoint: process.env.AZURE_OPENAI_ENDPOINT,
          apiVersion: process.env.AZURE_OPENAI_API_VERSION || "2025-04-01-preview",
        }),
      model: process.env.AZURE_OPENAI_MODEL || "gpt-5.5",
      maxOutputTokens: azureMaxOutputTokens(),
      retryCount: numberEnv("AZURE_OPENAI_RETRY_COUNT", 3, { min: 0, max: 10 }),
      retryBaseMs: numberEnv("AZURE_OPENAI_RETRY_BASE_MS", 2000, { min: 100 }),
    },
    telegram: {
      enabled: telegramEnabled,
      botToken: requireChannelEnv("TELEGRAM_BOT_TOKEN", telegramBotToken, {
        enabled: telegramEnabled,
        dryRun,
      }),
      chatId: requireChannelEnv("TELEGRAM_CHAT_ID", telegramChatId, {
        enabled: telegramEnabled,
        dryRun,
      }),
    },
    qq: {
      enabled: qqEnabled,
      apiUrl: requireChannelEnv("QQ_API_URL", qqApiUrl, { enabled: qqEnabled, dryRun }),
      groupId: requireChannelEnv("QQ_GROUP_ID", qqGroupId, { enabled: qqEnabled, dryRun }),
      key: requireChannelEnv("QQ_KEY", qqKey, { enabled: qqEnabled, dryRun }),
      userIds: intCsvEnv("QQ_AT_USER_IDS"),
      dailyLimit: numberEnv("QQ_DAILY_LIMIT", 3, { min: 0 }),
      dailyLimitTimeZone: process.env.QQ_DAILY_LIMIT_TIME_ZONE || "Asia/Shanghai",
    },
    source: {
      apiUrl: process.env.TRUMP_FEED_API_URL || "https://thetrumpfeed.org/api/posts",
      platforms: csvEnv("TRUMP_FEED_PLATFORMS", "truth-social"),
      limit: numberEnv("POST_LIMIT", 15, { min: 1, max: 100 }),
      dedupeByContent: boolEnv("DEDUPE_BY_CONTENT", true),
    },
    thresholds: {
      minUrgency: numberEnv("MIN_URGENCY", 8, { min: 1, max: 10 }),
      minConfidence: numberEnv("MIN_CONFIDENCE", 0.65, { min: 0, max: 1 }),
    },
    pollIntervalMs: numberEnv("POLL_INTERVAL_SECONDS", 60, { min: 10 }) * 1000,
    analysisDelayMs: numberEnv("ANALYSIS_DELAY_MS", 1000, { min: 0 }),
    stateFile: process.env.STATE_FILE || ".state/seen.json",
    logLevel: process.env.LOG_LEVEL || "info",
  };
}

function requireChannelEnv(name, value, { enabled, dryRun }) {
  if (enabled && !value && !dryRun) {
    throw new Error(`Missing required environment variable for enabled channel: ${name}`);
  }
  return value || "";
}

function azureMaxOutputTokens() {
  return numberEnv("AZURE_OPENAI_MAX_OUTPUT_TOKENS", 1024, { min: 1 });
}

function buildAzureResponsesUrl({ endpoint, apiVersion }) {
  if (!endpoint) {
    throw new Error(
      "Missing AZURE_OPENAI_RESPONSES_URL or AZURE_OPENAI_ENDPOINT. Example: https://your-resource-name.cognitiveservices.azure.com",
    );
  }

  const url = new URL(endpoint);
  url.pathname = `${url.pathname.replace(/\/$/, "")}/openai/responses`;
  url.searchParams.set("api-version", apiVersion);
  return url.toString();
}

function loadDotEnv(path = ".env") {
  if (!existsSync(path)) return;

  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;

    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if (!key || process.env[key] != null) continue;

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}
