#!/usr/bin/env node

const args = parseArgs(process.argv.slice(2));
const port = Number(args.port ?? 9223);
const baseUrl = args.cdpUrl ?? `http://127.0.0.1:${port}`;

if (args.help || (!args.list && !args.read && !args.navigate)) {
  usage();
  process.exit(args.help ? 0 : 1);
}

if (args.list) {
  const targets = await listTargets(baseUrl);
  console.log(
    JSON.stringify(
      targets.map(({ id, type, title, url }) => ({ id, type, title, url })),
      null,
      2,
    ),
  );
  process.exit(0);
}

const targets = await listTargets(baseUrl);
const target = chooseTarget(targets, args.urlMatch);
if (!target) {
  throw new Error("No matching page target found.");
}

const client = await connectCdp(target.webSocketDebuggerUrl);
try {
  await client.send("Runtime.enable");
  if (args.navigate) {
    await client.send("Page.enable");
    await client.send("Page.navigate", { url: String(args.navigate) });
    await sleep(Number(args.wait ?? 3500));
  } else if (args.wait) {
    await sleep(Number(args.wait));
  }

  const page = await readVisiblePage(client, Number(args.maxText ?? 1600));
  console.log(JSON.stringify(page, null, 2));
} finally {
  client.close();
}

function usage() {
  console.log(`Usage:
  node cdp-page.mjs --list [--port 9223]
  node cdp-page.mjs --read [--url-match text] [--max-text 1600]
  node cdp-page.mjs --navigate "https://example.com" [--wait 4000]

Options:
  --port <number>       Local CDP port. Default: 9223
  --cdp-url <url>       Full CDP base URL. Default: http://127.0.0.1:<port>
  --url-match <text>    Prefer a page whose URL or title contains text
  --wait <ms>           Wait before reading
  --max-text <number>   Maximum visible text sample length
`);
}

function parseArgs(argv) {
  const parsed = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = toCamel(arg.slice(2));
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      parsed[key] = true;
    } else {
      parsed[key] = next;
      i += 1;
    }
  }
  return parsed;
}

function toCamel(key) {
  return key.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}

async function listTargets(base) {
  const response = await fetch(`${base.replace(/\/$/, "")}/json/list`);
  if (!response.ok) {
    throw new Error(`Could not list CDP targets: HTTP ${response.status}`);
  }
  return response.json();
}

function chooseTarget(targets, urlMatch) {
  const pages = targets.filter((target) => target.type === "page");
  if (urlMatch) {
    const needle = String(urlMatch).toLowerCase();
    const match = pages.find((target) => {
      return (
        String(target.url ?? "").toLowerCase().includes(needle) ||
        String(target.title ?? "").toLowerCase().includes(needle)
      );
    });
    if (match) return match;
  }
  return pages.find((target) => !String(target.url ?? "").startsWith("devtools://")) ?? pages[0];
}

async function connectCdp(webSocketUrl) {
  const ws = new WebSocket(webSocketUrl);
  let id = 0;
  const pending = new Map();

  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message);
    }
  });

  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  return {
    send(method, params = {}) {
      const messageId = ++id;
      ws.send(JSON.stringify({ id: messageId, method, params }));
      return new Promise((resolve, reject) => {
        pending.set(messageId, { resolve, reject });
      });
    },
    close() {
      ws.close();
    },
  };
}

async function readVisiblePage(client, maxText) {
  const expression = `(() => {
    const clean = (value, limit = 200) => String(value || '').replace(/\\s+/g, ' ').trim().slice(0, limit);
    const bodyText = document.body ? clean(document.body.innerText, ${maxText}) : '';
    const inputs = [...document.querySelectorAll('input, textarea, select')].slice(0, 20).map((el) => ({
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute('type'),
      placeholder: el.getAttribute('placeholder'),
      aria: el.getAttribute('aria-label'),
      name: el.getAttribute('name')
    }));
    const buttons = [...document.querySelectorAll('button, [role="button"]')].slice(0, 30).map((el) => clean(el.innerText || el.textContent, 80)).filter(Boolean);
    const links = [...document.querySelectorAll('a[href]')].slice(0, 80).map((a) => ({
      text: clean(a.innerText || a.textContent, 180),
      href: String(a.href || '').slice(0, 220)
    })).filter((link) => link.text || link.href);
    const pricePattern = /[$€£¥￥]\\s*\\d+(?:\\s*[.,]\\s*\\d+)?|\\d+(?:[.,]\\d+)?\\s*(?:元|USD|EUR|GBP|CNY)/g;
    const prices = [...(document.body?.innerText || '').matchAll(pricePattern)].slice(0, 30).map((match) => clean(match[0], 40));
    return {
      title: document.title,
      url: location.href,
      textSample: bodyText,
      inputs,
      buttons,
      prices,
      links
    };
  })()`;

  const result = await client.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });

  const remote = result.result?.result;
  if (!remote || remote.subtype === "error") {
    throw new Error(remote?.description ?? "Page evaluation failed.");
  }
  return remote.value;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
