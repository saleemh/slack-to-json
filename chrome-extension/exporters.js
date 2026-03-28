(function () {
  function collapseBlocksText(blocks) {
    if (!blocks) {
      return "";
    }

    const out = [];

    function walk(value) {
      if (Array.isArray(value)) {
        value.forEach(walk);
        return;
      }

      if (!value || typeof value !== "object") {
        return;
      }

      const type = value.type;
      if (type === "text" || type === "link") {
        out.push(String(value.text || value.url || ""));
      }

      Object.values(value).forEach((child) => {
        if (child && (Array.isArray(child) || typeof child === "object")) {
          walk(child);
        }
      });
    }

    walk(blocks);
    return out.join(" ").trim();
  }

  function formatReactions(reactions) {
    if (!Array.isArray(reactions) || reactions.length === 0) {
      return "";
    }

    return reactions
      .map((reaction) => {
        const users = Array.isArray(reaction.users) ? reaction.users.join(",") : "";
        return `${reaction.name}:${reaction.count}[${users}]`;
      })
      .join("; ");
  }

  function formatFiles(files) {
    if (!files) {
      return "";
    }

    const list = Array.isArray(files) ? files : [files];
    return list
      .map((file) => {
        const name = file.name || file.title || "";
        const mimetype = file.mimetype || file.filetype || "";
        const link = file.permalink_public || file.permalink || file.url_private || "";
        return [name, mimetype, link].join("|");
      })
      .join("; ");
  }

  function formatAttachments(attachments) {
    if (!Array.isArray(attachments) || attachments.length === 0) {
      return "";
    }

    return attachments
      .map((attachment) => {
        const title = attachment.title || attachment.fallback || "";
        const url =
          attachment.original_url || attachment.title_link || attachment.from_url || "";
        return [title, url].join("|");
      })
      .join("; ");
  }

  function toDate(ts) {
    if (ts === null || ts === undefined || ts === "") {
      return null;
    }

    try {
      const seconds =
        typeof ts === "number" ? ts : Number.parseFloat(String(ts).split(".")[0]);
      if (!Number.isFinite(seconds)) {
        return null;
      }
      return new Date(seconds * 1000);
    } catch {
      return null;
    }
  }

  function formatIso(date) {
    return date ? date.toISOString() : "";
  }

  function formatLocal(date) {
    if (!date) {
      return "";
    }

    const timezoneOffsetMs = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() - timezoneOffsetMs).toISOString().slice(0, 19);
  }

  function normalizeMessages(exportData) {
    const history = Array.isArray(exportData.history) ? exportData.history : [];
    const replies = Array.isArray(exportData.replies) ? exportData.replies : [];

    const combined = [
      ...history.map((message) => ({ ...message, __capture_source: "history" })),
      ...replies.map((message) => ({ ...message, __capture_source: "reply" })),
    ].sort((a, b) => {
      return Number.parseFloat(a.ts || "0") - Number.parseFloat(b.ts || "0");
    });

    const rows = combined.map((message) => {
      const date = toDate(message.ts);
      const text = message.text || "";
      const blocksText = collapseBlocksText(message.blocks);

      return {
        capture_source: message.__capture_source,
        datetime_iso: formatIso(date),
        datetime_local: formatLocal(date),
        ts: message.ts || "",
        type: message.type || "",
        subtype: message.subtype || "",
        user_id: message.user || "",
        username: message.username || "",
        team: message.team || message.user_team || message.source_team || "",
        client_msg_id: message.client_msg_id || "",
        text,
        text_plain: blocksText || text,
        edited_ts:
          message.edited && typeof message.edited === "object"
            ? message.edited.ts || ""
            : message.edited || "",
        reactions: formatReactions(message.reactions),
        files: formatFiles(message.files),
        attachments: formatAttachments(message.attachments),
        permalink: message.permalink || "",
        thread_ts: message.thread_ts || "",
        reply_count: message.reply_count || "",
        reply_users: Array.isArray(message.reply_users)
          ? message.reply_users.join(",")
          : message.reply_users || "",
      };
    });

    return rows;
  }

  function buildMetaRows(exportData) {
    const meta = exportData.meta || {};
    return Object.entries(meta).map(([key, value]) => ({
      key,
      value: typeof value === "string" ? value : JSON.stringify(value),
    }));
  }

  function buildCaptureXlsxBlob(exportData) {
    const workbook = XLSX.utils.book_new();
    const rows = normalizeMessages(exportData);
    const metaRows = buildMetaRows(exportData);
    const messageHeaders = [
      "capture_source",
      "datetime_iso",
      "datetime_local",
      "ts",
      "type",
      "subtype",
      "user_id",
      "username",
      "team",
      "client_msg_id",
      "text",
      "text_plain",
      "edited_ts",
      "reactions",
      "files",
      "attachments",
      "permalink",
      "thread_ts",
      "reply_count",
      "reply_users",
    ];

    const messageSheet = XLSX.utils.json_to_sheet(rows, { header: messageHeaders });
    const metaSheet = XLSX.utils.json_to_sheet(metaRows, { header: ["key", "value"] });

    messageSheet["!autofilter"] = {
      ref: `A1:T${Math.max(rows.length + 1, 2)}`,
    };
    messageSheet["!cols"] = [
      { wch: 14 },
      { wch: 24 },
      { wch: 22 },
      { wch: 18 },
      { wch: 12 },
      { wch: 18 },
      { wch: 16 },
      { wch: 18 },
      { wch: 16 },
      { wch: 36 },
      { wch: 56 },
      { wch: 56 },
      { wch: 18 },
      { wch: 28 },
      { wch: 44 },
      { wch: 36 },
      { wch: 44 },
      { wch: 18 },
      { wch: 12 },
      { wch: 28 },
    ];
    metaSheet["!cols"] = [{ wch: 24 }, { wch: 90 }];

    XLSX.utils.book_append_sheet(workbook, messageSheet, "messages");
    XLSX.utils.book_append_sheet(workbook, metaSheet, "meta");

    const workbookArray = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });

    return new Blob([workbookArray], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }

  window.SlackCaptureExporters = {
    buildCaptureXlsxBlob,
  };
})();
