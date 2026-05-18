const levels = { debug: 10, info: 20, warn: 30, error: 40 };

export function createLogger(level = "info") {
  const threshold = levels[level] ?? levels.info;

  function write(kind, args) {
    if ((levels[kind] ?? levels.info) < threshold) return;
    const time = new Date().toISOString();
    console[kind === "debug" ? "log" : kind](`[${time}] ${kind.toUpperCase()}`, ...args);
  }

  return {
    debug: (...args) => write("debug", args),
    info: (...args) => write("info", args),
    warn: (...args) => write("warn", args),
    error: (...args) => write("error", args),
  };
}
