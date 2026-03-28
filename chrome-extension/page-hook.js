(() => {
  const PAGE_SOURCE = "slack-capture-page";
  const EXTENSION_SOURCE = "slack-capture-extension";
  const COMMAND_TYPE = "SLACK_CAPTURE_COMMAND";
  const RESPONSE_TYPE = "SLACK_CAPTURE_RESPONSE";

  if (window.__slackCap && window.__slackCap.__extensionHookInstalled) {
    return;
  }

  const nowISO = () => new Date().toISOString().replace(/[:.]/g, "-");

  const dl = (filename, text) => {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const store = {
    history: new Map(),
    replies: new Map(),
    meta: { startedAt: new Date().toISOString(), hits: [] },
  };

  const isSlackApiHit = (url) =>
    typeof url === "string" &&
    url.includes("/api/") &&
    (url.includes("conversations.history") || url.includes("conversations.replies"));

  async function ingest(url, json) {
    if (!json || json.ok !== true) {
      return;
    }

    const isHist = url.includes("conversations.history");
    const isRep = url.includes("conversations.replies");

    store.meta.hits.push({ t: Date.now(), url, count: (json.messages || []).length });

    for (const message of json.messages || []) {
      if (!message || !message.ts) {
        continue;
      }

      if (isHist) {
        store.history.set(message.ts, message);
      }

      if (isRep) {
        const key = `${message.thread_ts || "no_thread"}:${message.ts}`;
        store.replies.set(key, message);
      }
    }
  }

  const origFetch = window.fetch;
  window.fetch = async function (...args) {
    const res = await origFetch.apply(this, args);
    try {
      const req = args[0];
      const url = typeof req === "string" ? req : req?.url;
      if (isSlackApiHit(url)) {
        const clone = res.clone();
        clone.json().then((json) => ingest(url, json)).catch(() => {});
      }
    } catch {}
    return res;
  };

  const OrigXHR = window.XMLHttpRequest;
  function PatchedXHR() {
    const xhr = new OrigXHR();
    let requestUrl = "";
    const origOpen = xhr.open;

    xhr.open = function (method, url, ...rest) {
      requestUrl = url;
      return origOpen.call(this, method, url, ...rest);
    };

    xhr.addEventListener("load", () => {
      try {
        if (isSlackApiHit(requestUrl) && xhr.responseType !== "arraybuffer") {
          const text = xhr.responseText;
          if (!text) {
            return;
          }
          const json = JSON.parse(text);
          ingest(requestUrl, json);
        }
      } catch {}
    });

    return xhr;
  }

  window.XMLHttpRequest = PatchedXHR;

  function buildExport({ threads = true } = {}) {
    const history = [...store.history.values()].sort(
      (a, b) => parseFloat(a.ts) - parseFloat(b.ts)
    );

    const replies = threads
      ? [...store.replies.values()].sort((a, b) => parseFloat(a.ts) - parseFloat(b.ts))
      : [];

    return {
      meta: {
        ...store.meta,
        exportedAt: new Date().toISOString(),
        history_msgs: history.length,
        reply_msgs: replies.length,
        userAgent: navigator.userAgent,
      },
      history,
      replies,
    };
  }

  window.__slackCap = {
    __extensionHookInstalled: true,
    stats() {
      return {
        history_msgs: store.history.size,
        reply_msgs: store.replies.size,
        hits: store.meta.hits.length,
        startedAt: store.meta.startedAt,
      };
    },
    snapshot({ threads = true } = {}) {
      return buildExport({ threads });
    },
    download({ threads = true } = {}) {
      const out = buildExport({ threads });
      const filename = `slack-capture-${nowISO()}.json`;
      dl(filename, JSON.stringify(out, null, 2));
      return out.meta;
    },
    reset() {
      store.history.clear();
      store.replies.clear();
      store.meta.hits = [];
      store.meta.startedAt = new Date().toISOString();
      return this.stats();
    },
  };

  window.addEventListener("message", async (event) => {
    if (event.source !== window) {
      return;
    }

    const data = event.data;
    if (!data || data.source !== EXTENSION_SOURCE || data.type !== COMMAND_TYPE) {
      return;
    }

    const respond = (payload) => {
      window.postMessage(
        {
          source: PAGE_SOURCE,
          type: RESPONSE_TYPE,
          requestId: data.requestId,
          ...payload,
        },
        window.location.origin
      );
    };

    try {
      if (data.command === "PING") {
        respond({ ok: true, result: { ready: true } });
        return;
      }

      if (data.command === "GET_STATS") {
        respond({ ok: true, result: window.__slackCap.stats() });
        return;
      }

      if (data.command === "RESET_CAPTURE") {
        respond({ ok: true, result: window.__slackCap.reset() });
        return;
      }

      if (data.command === "DOWNLOAD_CAPTURE") {
        const out = window.__slackCap.snapshot({
          threads: data.payload?.threads !== false,
        });
        respond({
          ok: true,
          result: {
            filename: `slack-capture-${nowISO()}.json`,
            meta: out.meta,
            data: out,
          },
        });
        return;
      }

      respond({ ok: false, error: `Unknown command: ${data.command}` });
    } catch (error) {
      respond({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  console.log("Slack capture extension hook enabled.");
})();
