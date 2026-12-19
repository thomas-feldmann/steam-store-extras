/** Remembers answers for a while. Two questions at the same time share one request. Errors are not remembered. */
export function remember(minutes, fn) {
  const known = new Map();
  return (key, ...args) => {
    const old = known.get(key);
    if (old && Date.now() - old.time < minutes * 60000) return old.answer;
    const answer = fn(key, ...args);
    known.set(key, { time: Date.now(), answer });
    answer.catch(() => known.delete(key));
    if (known.size > 500) known.delete(known.keys().next().value);
    return answer;
  };
}

export async function getJson(url, options = {}) {
  const answer = await fetch(url, { signal: AbortSignal.timeout(20000), ...options });
  if (answer.status === 404) return null;
  // Only the host: the address can contain a key.
  if (!answer.ok) throw new Error(`${new URL(url).host} answered ${answer.status}`);
  return answer.json();
}
