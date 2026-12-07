// The discovery log. One clear job: timestamped lines of what was found, newest first.
export function createLog() {
  return [];
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total - minutes * 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function formatCountdown(seconds) {
  return formatClock(seconds);
}

export function addLog(log, elapsed, text) {
  log.unshift({ time: formatClock(elapsed), text });
  if (log.length > 40) log.length = 40;
}
