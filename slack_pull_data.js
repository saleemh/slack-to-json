(() => {
    // --- tiny utilities ---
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
  
    // --- storage (dedupe by ts) ---
    const store = {
      history: new Map(),   // ts -> message
      replies: new Map(),   // `${thread_ts}:${ts}` -> message
      meta: { startedAt: new Date().toISOString(), hits: [] },
    };
  
    const isSlackApiHit = (url) =>
      typeof url === "string" &&
      url.includes("/api/") &&
      (url.includes("conversations.history") || url.includes("conversations.replies"));
  
    async function ingest(url, json) {
      if (!json || json.ok !== true) return;
      const isHist = url.includes("conversations.history");
      const isRep  = url.includes("conversations.replies");
  
      store.meta.hits.push({ t: Date.now(), url, count: (json.messages || []).length });
  
      for (const m of (json.messages || [])) {
        if (!m || !m.ts) continue;
        if (isHist) store.history.set(m.ts, m);
        if (isRep) {
          const key = `${m.thread_ts || "no_thread"}:${m.ts}`;
          store.replies.set(key, m);
        }
      }
    }
  
    // --- hook fetch ---
    const origFetch = window.fetch;
    window.fetch = async function (...args) {
      const res = await origFetch.apply(this, args);
      try {
        const req = args[0];
        const url = (typeof req === "string") ? req : req?.url;
        if (isSlackApiHit(url)) {
          const clone = res.clone();
          clone.json().then((j) => ingest(url, j)).catch(() => {});
        }
      } catch {}
      return res;
    };
  
    // --- hook XHR ---
    const OrigXHR = window.XMLHttpRequest;
    function PatchedXHR() {
      const xhr = new OrigXHR();
      let _url = "";
      const origOpen = xhr.open;
      xhr.open = function (method, url, ...rest) {
        _url = url;
        return origOpen.call(this, method, url, ...rest);
      };
      xhr.addEventListener("load", () => {
        try {
          if (isSlackApiHit(_url) && xhr.responseType !== "arraybuffer") {
            const txt = xhr.responseText;
            if (!txt) return;
            const j = JSON.parse(txt);
            ingest(_url, j);
          }
        } catch {}
      });
      return xhr;
    }
    window.XMLHttpRequest = PatchedXHR;
  
    // --- public controls ---
    window.__slackCap = {
      stats() {
        return {
          history_msgs: store.history.size,
          reply_msgs: store.replies.size,
          hits: store.meta.hits.length,
          startedAt: store.meta.startedAt,
        };
      },
      download({ threads = true } = {}) {
        // combine + sort by ts (numeric compare)
        const hist = [...store.history.values()];
        hist.sort((a,b) => parseFloat(a.ts) - parseFloat(b.ts));
  
        let reps = [];
        if (threads) {
          reps = [...store.replies.values()];
          reps.sort((a,b) => parseFloat(a.ts) - parseFloat(b.ts));
        }
  
        const out = {
          meta: {
            ...store.meta,
            exportedAt: new Date().toISOString(),
            history_msgs: hist.length,
            reply_msgs: reps.length,
            userAgent: navigator.userAgent,
          },
          history: hist,
          replies: reps,
        };
  
        dl(`slack-capture-${nowISO()}.json`, JSON.stringify(out, null, 2));
        return out.meta;
      },
      reset() {
        store.history.clear();
        store.replies.clear();
        store.meta.hits = [];
        store.meta.startedAt = new Date().toISOString();
        return this.stats();
      }
    };
  
    console.log("✅ Slack capture enabled. Scroll to load messages, then run:");
    console.log("   __slackCap.stats()");
    console.log("   __slackCap.download({threads:true})");
  })();