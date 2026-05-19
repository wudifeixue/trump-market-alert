import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export async function loadState(path) {
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw);
    return {
      initialized: Boolean(parsed.initialized),
      seenIds: Array.isArray(parsed.seenIds) ? parsed.seenIds : [],
      seenContentKeys: Array.isArray(parsed.seenContentKeys) ? parsed.seenContentKeys : [],
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
      channelCounts: parsed.channelCounts && typeof parsed.channelCounts === "object" ? parsed.channelCounts : {},
    };
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { initialized: false, seenIds: [], seenContentKeys: [], alerts: [], channelCounts: {} };
  }
}

export async function saveState(path, state) {
  await mkdir(dirname(path), { recursive: true });
  const compact = {
    initialized: state.initialized,
    seenIds: [...new Set(state.seenIds)].slice(-1000),
    seenContentKeys: [...new Set(state.seenContentKeys || [])].slice(-1000),
    alerts: state.alerts.slice(-200),
    channelCounts: pruneChannelCounts(state.channelCounts || {}),
  };
  await writeFile(path, `${JSON.stringify(compact, null, 2)}\n`, "utf8");
}

function pruneChannelCounts(channelCounts) {
  const pruned = {};
  for (const [channel, counts] of Object.entries(channelCounts)) {
    if (!counts || typeof counts !== "object") continue;
    const entries = Object.entries(counts).slice(-30);
    pruned[channel] = Object.fromEntries(entries);
  }
  return pruned;
}
