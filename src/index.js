import { createAnalyzer } from "./analyzer.js";
import { loadConfig } from "./config.js";
import { createLogger } from "./logger.js";
import { formatQQMessage, sendQQGroupMessage } from "./qq.js";
import { fetchTrumpFeedPosts } from "./sources/theTrumpFeed.js";
import { loadState, saveState } from "./state.js";
import { formatTelegramMessage, sendTelegramAlert } from "./telegram.js";

const config = loadConfig();
const logger = createLogger(config.logLevel);
const analyzePost = createAnalyzer(config.azureOpenAI);

async function main() {
  logger.info(
    `Starting Trump Market Alert (${config.once ? "once" : "polling"}, dryRun=${config.dryRun}, platforms=${config.source.platforms.join(",")})`,
  );

  let stopping = false;
  process.on("SIGINT", () => {
    stopping = true;
    logger.info("Received SIGINT, stopping after current cycle");
  });
  process.on("SIGTERM", () => {
    stopping = true;
    logger.info("Received SIGTERM, stopping after current cycle");
  });

  do {
    await runCycle();
    if (config.once || stopping) break;
    await sleep(config.pollIntervalMs);
  } while (!stopping);
}

async function runCycle() {
  const state = await loadState(config.stateFile);
  const posts = await fetchTrumpFeedPosts(config.source, logger);
  const seen = new Set(state.seenIds);
  const newPosts = posts.filter((post) => !seen.has(post.id));

  if (!state.initialized && !config.backfillOnStart) {
    logger.info(`First run: seeding ${posts.length} visible posts without alerting`);
    state.initialized = true;
    state.seenIds.push(...posts.map((post) => post.id));
    await saveState(config.stateFile, state);
    return;
  }

  logger.info(`Fetched ${posts.length} posts; ${newPosts.length} new`);

  for (const post of newPosts) {
    let processed = false;
    try {
      await processPost(post, state);
      processed = true;
    } catch (error) {
      logger.error(`Failed to process ${post.id}:`, error);
      if (error.status === 429) {
        logger.warn("Azure OpenAI is rate limited; stopping this cycle and retrying later");
        break;
      }
    } finally {
      if (processed) {
        state.seenIds.push(post.id);
      }
      state.initialized = true;
      await saveState(config.stateFile, state);
    }
    if (config.analysisDelayMs > 0) {
      await sleep(config.analysisDelayMs);
    }
  }
}

async function processPost(post, state) {
  logger.info(`Analyzing ${post.platform} ${post.url || post.id}`);
  const analysis = await analyzePost(post);
  const passesThreshold =
    analysis.should_alert &&
    analysis.market_related &&
    analysis.useful &&
    analysis.urgent &&
    analysis.urgency >= config.thresholds.minUrgency &&
    analysis.confidence >= config.thresholds.minConfidence;

  logger.info(
    `Decision alert=${passesThreshold} urgency=${analysis.urgency} confidence=${analysis.confidence} assets=${analysis.affected_assets.join("|") || "none"}`,
  );

  if (!passesThreshold) return;

  const telegramMessage = formatTelegramMessage(post, analysis);
  const qqMessage = formatQQMessage(post, analysis);
  if (config.dryRun) {
    if (config.telegram.enabled) {
      logger.warn("DRY_RUN=true; Telegram message not sent:\n" + telegramMessage);
    }
    if (config.qq.enabled) {
      logger.warn("DRY_RUN=true; QQ message not sent:\n" + qqMessage);
    }
  } else {
    if (config.telegram.enabled) {
      await sendTelegramAlert(config.telegram, telegramMessage);
      logger.info("Telegram alert sent");
    }
    if (config.qq.enabled) {
      await sendQQGroupMessage(config.qq, qqMessage);
      logger.info("QQ group alert sent");
    }
  }

  state.alerts.push({
    postId: post.id,
    sentAt: new Date().toISOString(),
    urgency: analysis.urgency,
    confidence: analysis.confidence,
    assets: analysis.affected_assets,
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((error) => {
  logger.error(error);
  process.exitCode = 1;
});
