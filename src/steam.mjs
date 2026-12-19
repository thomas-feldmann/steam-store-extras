// Talks to the Steam client through the local debugging interface of its built-in browser.

export async function pages(devtools) {
  const answer = await fetch(`${devtools}/json`, { signal: AbortSignal.timeout(5000) });
  return (await answer.json()).filter((page) => page.type === 'page' && page.webSocketDebuggerUrl);
}

/** Runs a function inside a page. Only plain data goes in and comes out. */
export function run(page, fn, ...args) {
  const expression = `(${fn})(${args.map((arg) => JSON.stringify(arg) ?? 'undefined').join(',')})`;
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    const end = (done, value) => { clearTimeout(timer); socket.close(); done(value); };
    const timer = setTimeout(() => end(reject, new Error('the page did not answer')), 20000);
    socket.onopen = () => socket.send(JSON.stringify({
      id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true },
    }));
    socket.onmessage = (message) => {
      const data = JSON.parse(message.data);
      if (data.id !== 1) return;
      const error = data.error?.message || data.result?.exceptionDetails?.exception?.description || data.result?.exceptionDetails?.text;
      error ? end(reject, new Error(error)) : end(resolve, data.result?.result?.value);
    };
    socket.onerror = () => end(reject, new Error('no connection to the page'));
  });
}

// ---------- The functions below run inside the store page ----------

/** Waits for the place above the buy buttons. Returns what the boxes need to know about the game. */
export async function inspect() {
  const place = () => document.querySelector('#game_area_purchase, .game_area_purchase_game_wrapper, .game_area_purchase_game, #game_area_play');
  for (let i = 0; i < 40 && !place(); i++) await new Promise((next) => setTimeout(next, 250));
  if (!place()) return null;
  const names = (selector) => [...new Set([...document.querySelectorAll(selector)].map((a) => a.textContent.trim()).filter(Boolean))];
  const rows = [...document.querySelectorAll('#genresAndManufacturer .dev_row, .glance_ctn .dev_row')];
  const linked = (kind) => rows.flatMap((row) => [...row.querySelectorAll('a')])
    .filter((a) => new RegExp(`[?/&](${kind})[=/]`).test(a.href)).map((a) => a.textContent.trim());
  const developers = names('#developers_list a');
  const studios = [...new Set([...developers, ...linked('developer'), ...linked('publisher'),
    ...rows.slice(0, 2).flatMap((row) => [...row.querySelectorAll('a')].map((a) => a.textContent.trim()))])].filter(Boolean);
  return { language: document.documentElement.lang || navigator.language, studios };
}

export const present = () => Boolean(document.getElementById('store-extras'));

/** Draws one box. Text is only ever set as text, so nothing from the network can become part of the page's code. */
export function draw(box, order) {
  const place = document.querySelector('#game_area_purchase, .game_area_purchase_game_wrapper, .game_area_purchase_game, #game_area_play');
  if (!place) return false;
  let all = document.getElementById('store-extras');
  if (!all) {
    all = document.createElement('div');
    all.id = 'store-extras';
    all.style.cssText = 'display:flex;flex-direction:column;gap:12px;margin:0 0 16px';
    place.parentNode.insertBefore(all, place);
  }
  const part = ({ text, url, strong, big, color, badge, chip, dim }) => {
    const safe = /^https?:\/\//i.test(url || '');
    const el = document.createElement(safe ? 'a' : 'span');
    el.textContent = text;
    if (safe) el.href = `steam://openurl_external/${url}`;
    el.style.cssText = (safe ? 'color:#66c0f4;' : '') + (strong ? 'color:#fff;font-weight:bold;' : '') + (big ? 'font-size:15px;' : '')
      + (dim ? 'color:#8f98a0;' : '') + (badge ? 'background:#4c6b22;color:#beee11;padding:0 4px;' : '')
      + (chip ? 'background:rgba(0,0,0,.25);color:#c6d4df;padding:2px 8px;border-radius:2px;text-decoration:none;margin:3px 6px 3px 0;display:inline-block;' : '');
    if (color) el.style.color = color;
    return el;
  };
  const el = document.createElement('section');
  el.dataset.box = box.id;
  el.style.cssText = 'padding:12px 16px;border-radius:3px;background:linear-gradient(90deg,rgba(32,48,64,.95),rgba(24,36,48,.95));'
    + 'color:#c6d4df;font-size:13px;line-height:1.6';
  el.style.borderLeft = `3px solid ${box.accent}`;
  el.style.order = order;
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px';
  head.append(part({ text: box.title, strong: true }));
  if (box.link) head.append(part(box.link));
  el.append(head, ...box.lines.map((line) => {
    const row = document.createElement('div');
    line.forEach((item, i) => row.append(...(i && !item.chip ? [' '] : []), part(item)));
    return row;
  }));
  all.querySelector(`[data-box="${box.id}"]`)?.remove();
  all.append(el);
  return true;
}
