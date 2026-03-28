const statusEl = document.getElementById("status");
const messageEl = document.getElementById("message");
const buttons = {
  start: document.getElementById("startBtn"),
  stats: document.getElementById("statsBtn"),
  downloadJson: document.getElementById("downloadJsonBtn"),
  downloadXlsx: document.getElementById("downloadXlsxBtn"),
  reset: document.getElementById("resetBtn"),
};

function setMessage(text, isError = false) {
  messageEl.textContent = text || "";
  messageEl.classList.toggle("error", isError);
}

function setStatus(data) {
  statusEl.textContent = typeof data === "string" ? data : JSON.stringify(data, null, 2);
}

function setBusy(isBusy) {
  Object.values(buttons).forEach((button) => {
    button.disabled = isBusy;
  });
}

async function getActiveSlackTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const [tab] = tabs;
  if (!tab || !tab.id) {
    throw new Error("No active tab found.");
  }

  const url = tab.url || "";
  const isSlack =
    url.startsWith("https://app.slack.com/") ||
    /^https:\/\/[^/]+\.slack\.com\//.test(url);

  if (!isSlack) {
    throw new Error("Open Slack Web in the active tab first.");
  }

  return tab;
}

function sendTabMessage(tabId, payload) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, payload, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }

      if (!response) {
        reject(new Error("No response from Slack tab."));
        return;
      }

      if (!response.ok) {
        reject(new Error(response.error || "Slack capture command failed."));
        return;
      }

      resolve(response.result);
    });
  });
}

async function runAction(action) {
  setBusy(true);
  setMessage("");

  try {
    const tab = await getActiveSlackTab();
    const result = await sendTabMessage(tab.id, action);

    if (action.type === "DOWNLOAD_CAPTURE" && action.format === "json") {
      const blob = new Blob([JSON.stringify(result.data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);

      try {
        await chrome.downloads.download({
          url,
          filename: result.filename,
          saveAs: true,
        });
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      setStatus(result.meta);
      setMessage(`Downloaded ${result.filename}`);
      return;
    }

    if (action.type === "DOWNLOAD_CAPTURE" && action.format === "xlsx") {
      const xlsxFilename = result.filename.replace(/\.json$/i, ".xlsx");
      const blob = window.SlackCaptureExporters.buildCaptureXlsxBlob(result.data);
      const url = URL.createObjectURL(blob);

      try {
        await chrome.downloads.download({
          url,
          filename: xlsxFilename,
          saveAs: true,
        });
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      setStatus(result.meta);
      setMessage(`Exported ${xlsxFilename}`);
      return;
    }

    setStatus(result);

    if (action.type === "START_CAPTURE") {
      setMessage("Capture hook is installed for this tab.");
    } else if (action.type === "RESET_CAPTURE") {
      setMessage("Capture state reset.");
    } else if (action.type === "GET_STATS") {
      setMessage("Capture stats refreshed.");
    }
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    setBusy(false);
  }
}

async function initializePopup() {
  setBusy(true);
  setMessage("");

  try {
    const tab = await getActiveSlackTab();
    const result = await sendTabMessage(tab.id, { type: "GET_STATS" });
    setStatus(result);
    setMessage("Capture stats refreshed.");
  } catch (error) {
    setStatus(
      "Open Slack Web, click Start Capture, then scroll channels and open threads to load data."
    );
    setMessage("", false);
  } finally {
    setBusy(false);
  }
}

buttons.start.addEventListener("click", () => {
  runAction({ type: "START_CAPTURE" });
});

buttons.stats.addEventListener("click", () => {
  runAction({ type: "GET_STATS" });
});

buttons.downloadJson.addEventListener("click", () => {
  runAction({ type: "DOWNLOAD_CAPTURE", threads: true, format: "json" });
});

buttons.downloadXlsx.addEventListener("click", () => {
  runAction({ type: "DOWNLOAD_CAPTURE", threads: true, format: "xlsx" });
});

buttons.reset.addEventListener("click", () => {
  runAction({ type: "RESET_CAPTURE" });
});

initializePopup();
