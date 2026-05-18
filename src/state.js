import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export async function loadState(path) {
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw);
    return {
      initialized: Boolean(parsed.initialized),
      seenIds: Array.isArray(parsed.seenIds) ? parsed.seenIds : [],
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
    };
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { initialized: false, seenIds: [], alerts: [] };
  }
}

export async function saveState(path, state) {
  await mkdir(dirname(path), { recursive: true });
  const compact = {
    initialized: state.initialized,
    seenIds: [...new Set(state.seenIds)].slice(-1000),
    alerts: state.alerts.slice(-200),
  };
  await writeFile(path, `${JSON.stringify(compact, null, 2)}\n`, "utf8");
}
