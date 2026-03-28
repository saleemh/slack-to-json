(function () {
  const PAGE_SOURCE = "slack-capture-page";
  const EXTENSION_SOURCE = "slack-capture-extension";
  const COMMAND_TYPE = "SLACK_CAPTURE_COMMAND";
  const RESPONSE_TYPE = "SLACK_CAPTURE_RESPONSE";
  const HOOK_SCRIPT_ID = "slack-capture-page-hook";

  let hookInjected = false;
  let nextRequestId = 1;
  const pendingRequests = new Map();

  window.addEventListener("message", (event) => {
    if (event.source !== window) {
      return;
    }

    const data = event.data;
    if (!data || data.source !== PAGE_SOURCE || data.type !== RESPONSE_TYPE) {
      return;
    }

    const pending = pendingRequests.get(data.requestId);
    if (!pending) {
      return;
    }

    clearTimeout(pending.timeoutId);
    pendingRequests.delete(data.requestId);
    pending.resolve(data);
  });

  function postPageCommand(command, payload = {}, timeoutMs = 2500) {
    return new Promise((resolve, reject) => {
      const requestId = `req-${Date.now()}-${nextRequestId++}`;
      const timeoutId = setTimeout(() => {
        pendingRequests.delete(requestId);
        reject(new Error("Slack page hook did not respond in time."));
      }, timeoutMs);

      pendingRequests.set(requestId, { resolve, reject, timeoutId });

      window.postMessage(
        {
          source: EXTENSION_SOURCE,
          type: COMMAND_TYPE,
          requestId,
          command,
          payload,
        },
        window.location.origin
      );
    });
  }

  async function isHookAvailable() {
    try {
      const response = await postPageCommand("PING", {}, 600);
      return Boolean(response && response.ok);
    } catch {
      return false;
    }
  }

  async function injectHook() {
    if (hookInjected || document.getElementById(HOOK_SCRIPT_ID)) {
      hookInjected = true;
      return;
    }

    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.id = HOOK_SCRIPT_ID;
      script.src = chrome.runtime.getURL("page-hook.js");
      script.onload = () => {
        hookInjected = true;
        script.remove();
        resolve();
      };
      script.onerror = () => {
        reject(new Error("Failed to inject page capture hook."));
      };
      (document.head || document.documentElement).appendChild(script);
    });
  }

  async function ensureHookStarted() {
    if (await isHookAvailable()) {
      return;
    }

    await injectHook();

    if (!(await isHookAvailable())) {
      throw new Error("Capture hook was injected but is not responding.");
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const supported = new Set([
      "START_CAPTURE",
      "GET_STATS",
      "RESET_CAPTURE",
      "DOWNLOAD_CAPTURE",
    ]);

    if (!message || !supported.has(message.type)) {
      return false;
    }

    (async () => {
      try {
        if (message.type === "START_CAPTURE") {
          await ensureHookStarted();
          const response = await postPageCommand("GET_STATS");
          sendResponse({ ok: true, result: response.result });
          return;
        }

        if (!(await isHookAvailable())) {
          sendResponse({
            ok: false,
            error: "Capture is not running. Click Start Capture first.",
          });
          return;
        }

        if (message.type === "GET_STATS") {
          const response = await postPageCommand("GET_STATS");
          sendResponse({ ok: true, result: response.result });
          return;
        }

        if (message.type === "RESET_CAPTURE") {
          const response = await postPageCommand("RESET_CAPTURE");
          sendResponse({ ok: true, result: response.result });
          return;
        }

        if (message.type === "DOWNLOAD_CAPTURE") {
          const response = await postPageCommand(
            "DOWNLOAD_CAPTURE",
            { threads: message.threads !== false },
            10000
          );
          sendResponse({ ok: true, result: response.result });
          return;
        }

        sendResponse({ ok: false, error: "Unsupported command." });
      } catch (error) {
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    })();

    return true;
  });
})();
