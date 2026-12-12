const MENU_ID = "zotero-inplace-pdf-restore-menuitem";
const TOAST_ID = "zotero-inplace-pdf-restore-toast";
const MODAL_ID = "zotero-inplace-pdf-restore-modal";
const LOG_PREFIX = "[InPlaceRestore]";
const HTML_NS = "http://www.w3.org/1999/xhtml";

const STRINGS = {
  en: {
    menuLabel: "Restore Missing PDFs In-Place (Keep Annotations)",
    headlineRunning: (cur, total) => `Restoring PDFs... (${cur}/${total})`,
    headlineDone: (s, k, f) => `Done: ${s} restored · ${k} skipped · ${f} failed`,
    clickHint: "Click to view details",
    modalTitle: "PDF Restore Report",
    tabAll: "All",
    tabSuccess: "Restored",
    tabFailed: "Failed",
    tabSkipped: "Skipped",
    emptyList: "No items in this category.",
    close: "Close",
    invalidPdf: "Response is not a valid PDF",
    reasonHasLocal: "Local PDF already exists",
    reasonNoMissing: "No missing PDF attachment",
    reasonNoSource: "No open-access source found"
  },
  zh: {
    menuLabel: "原地补全缺失 PDF (保留批注)",
    headlineRunning: (cur, total) => `正在补全 PDF... (${cur}/${total})`,
    headlineDone: (s, k, f) => `完成：${s} 成功 · ${k} 跳过 · ${f} 失败`,
    clickHint: "点击查看详情列表",
    modalTitle: "PDF 补全结果详情",
    tabAll: "全部",
    tabSuccess: "成功",
    tabFailed: "失败",
    tabSkipped: "跳过",
    emptyList: "当前分类下无记录。",
    close: "关闭",
    invalidPdf: "返回内容不是有效的 PDF",
    reasonHasLocal: "本地已存在 PDF 文件",
    reasonNoMissing: "无缺失的 PDF 附件记录",
    reasonNoSource: "未匹配到公开下载源"
  }
};

function getStrings(window) {
  const locale = (
    (window && window.Zotero && window.Zotero.locale) ||
    (typeof Zotero !== "undefined" && Zotero.locale) ||
    ""
  ).toLowerCase();
  return locale.startsWith("zh") ? STRINGS.zh : STRINGS.en;
}

function isDarkMode(window) {
  try {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch (e) {
    return false;
  }
}

function log(window, msg, isError = false) {
  const text = `${LOG_PREFIX} ${msg}`;
  try {
    if (window && window.Zotero) window.Zotero.debug(text);
    if (window && window.console) {
      if (isError) window.console.error(text);
      else window.console.log(text);
    }
  } catch (e) {}
}

function removeUI(window) {
  const doc = window.document;
  for (const id of [TOAST_ID, MODAL_ID]) {
    const el = doc.getElementById(id);
    if (el) el.remove();
  }
}

function addMenuToWindow(window) {
  const doc = window.document;
  const itemMenu = doc.getElementById("zotero-itemmenu");
  if (!itemMenu || doc.getElementById(MENU_ID)) return;

  const t = getStrings(window);
  const menuItem = doc.createXULElement("menuitem");
  menuItem.id = MENU_ID;
  menuItem.setAttribute("label", t.menuLabel);
  menuItem.addEventListener("command", () => restoreSelectedPDFs(window));
  itemMenu.appendChild(menuItem);
}

function startup() {
  if (typeof Zotero !== "undefined") {
    for (const win of Zotero.getMainWindows()) addMenuToWindow(win);
  }
}

function shutdown() {
  if (typeof Zotero !== "undefined") {
    for (const win of Zotero.getMainWindows()) {
      const el = win.document.getElementById(MENU_ID);
      if (el) el.remove();
      removeUI(win);
    }
  }
}

function install() {}
function uninstall() {}
function onMainWindowLoad({ window }) { addMenuToWindow(window); }
function onMainWindowUnload({ window }) {
  const el = window.document.getElementById(MENU_ID);
  if (el) el.remove();
  removeUI(window);
}

function createToast(window) {
  const doc = window.document;
  const existing = doc.getElementById(TOAST_ID);
  if (existing) existing.remove();

  const dark = isDarkMode(window);
  const toast = doc.createElementNS(HTML_NS, "div");
  toast.id = TOAST_ID;

  const positionToast = () => {
    const pane = doc.getElementById("zotero-items-pane") || doc.getElementById("zotero-items-tree");
    if (pane) {
      const rect = pane.getBoundingClientRect();
      toast.style.right = `${Math.max(12, window.innerWidth - rect.right + 16)}px`;
      toast.style.bottom = `${Math.max(12, window.innerHeight - rect.bottom + 16)}px`;
    } else {
      toast.style.right = "20px";
      toast.style.bottom = "20px";
    }
  };

  Object.assign(toast.style, {
    position: "fixed",
    zIndex: "9999",
    minWidth: "260px",
    maxWidth: "380px",
    padding: "11px 14px",
    borderRadius: "10px",
    backgroundColor: dark ? "#25262b" : "#ffffff",
    color: dark ? "#f1f3f5" : "#212529",
    border: `1px solid ${dark ? "#373a40" : "#dee2e6"}`,
    boxShadow: dark
      ? "0 8px 24px rgba(0, 0, 0, 0.45)"
      : "0 8px 24px rgba(0, 0, 0, 0.14)",
    fontFamily: "system-ui, -apple-system, sans-serif",
    fontSize: "13px",
    lineHeight: "1.4",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    cursor: "default",
    userSelect: "none",
    transition: "opacity 0.2s ease, transform 0.2s ease"
  });

  const textWrap = doc.createElementNS(HTML_NS, "div");
  textWrap.style.flex = "1";

  const mainText = doc.createElementNS(HTML_NS, "div");
  mainText.style.fontWeight = "600";

  const subText = doc.createElementNS(HTML_NS, "div");
  Object.assign(subText.style, {
    fontSize: "11.5px",
    marginTop: "2px",
    color: dark ? "#909296" : "#6c757d",
    display: "none"
  });

  textWrap.appendChild(mainText);
  textWrap.appendChild(subText);

  const closeBtn = doc.createElementNS(HTML_NS, "span");
  closeBtn.textContent = "×";
  Object.assign(closeBtn.style, {
    fontSize: "16px",
    lineHeight: "1",
    padding: "2px 6px",
    borderRadius: "6px",
    cursor: "pointer",
    color: dark ? "#909296" : "#868e96"
  });
  closeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    dismiss();
  });

  toast.appendChild(textWrap);
  toast.appendChild(closeBtn);
  doc.documentElement.appendChild(toast);
  positionToast();

  let hideTimer = null;
  const dismiss = () => {
    if (hideTimer) clearTimeout(hideTimer);
    window.removeEventListener("resize", positionToast);
    toast.remove();
  };

  window.addEventListener("resize", positionToast);
  toast.addEventListener("mouseenter", () => {
    if (hideTimer) clearTimeout(hideTimer);
  });

  return {
    setProgress(text) {
      mainText.textContent = text;
      positionToast();
    },
    setDone(text, hint, onClick) {
      mainText.textContent = text;
      subText.textContent = hint;
      subText.style.display = "block";
      toast.style.cursor = "pointer";
      positionToast();

      toast.addEventListener("click", () => {
        dismiss();
        onClick();
      });

      const startTimer = () => {
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(dismiss, 10000);
      };
      toast.addEventListener("mouseleave", startTimer);
      startTimer();
    }
  };
}

function showReportModal(window, results, t) {
  const doc = window.document;
  const existing = doc.getElementById(MODAL_ID);
  if (existing) existing.remove();

  const dark = isDarkMode(window);
  const overlay = doc.createElementNS(HTML_NS, "div");
  overlay.id = MODAL_ID;
  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "10000",
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "system-ui, -apple-system, sans-serif"
  });

  const dialog = doc.createElementNS(HTML_NS, "div");
  Object.assign(dialog.style, {
    width: "540px",
    maxWidth: "90vw",
    maxHeight: "72vh",
    backgroundColor: dark ? "#1f2024" : "#ffffff",
    color: dark ? "#f1f3f5" : "#212529",
    border: `1px solid ${dark ? "#373a40" : "#dee2e6"}`,
    borderRadius: "12px",
    boxShadow: "0 16px 40px rgba(0, 0, 0, 0.35)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden"
  });

  // Header
  const header = doc.createElementNS(HTML_NS, "div");
  Object.assign(header.style, {
    padding: "14px 18px",
    borderBottom: `1px solid ${dark ? "#2c2e33" : "#e9ecef"}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontWeight: "600",
    fontSize: "14px"
  });
  const titleEl = doc.createElementNS(HTML_NS, "span");
  titleEl.textContent = t.modalTitle;
  const closeEl = doc.createElementNS(HTML_NS, "span");
  closeEl.textContent = "×";
  Object.assign(closeEl.style, {
    fontSize: "20px",
    lineHeight: "1",
    cursor: "pointer",
    padding: "0 4px",
    color: dark ? "#909296" : "#868e96"
  });
  header.appendChild(titleEl);
  header.appendChild(closeEl);

  // Tabs
  const counts = {
    all: results.length,
    success: results.filter((r) => r.status === "success").length,
    failed: results.filter((r) => r.status === "failed").length,
    skipped: results.filter((r) => r.status === "skipped").length
  };

  const tabBar = doc.createElementNS(HTML_NS, "div");
  Object.assign(tabBar.style, {
    display: "flex",
    gap: "8px",
    padding: "10px 18px",
    borderBottom: `1px solid ${dark ? "#2c2e33" : "#e9ecef"}`
  });

  const listWrap = doc.createElementNS(HTML_NS, "div");
  Object.assign(listWrap.style, {
    flex: "1",
    overflowY: "auto",
    padding: "10px 18px 16px"
  });

  const badgeColors = {
    success: { bg: dark ? "#1b3a2b" : "#e6f4ea", fg: dark ? "#69db7c" : "#1e7e34", label: t.tabSuccess },
    failed: { bg: dark ? "#3f1d20" : "#fce8e6", fg: dark ? "#ff8787" : "#c92a2a", label: t.tabFailed },
    skipped: { bg: dark ? "#2c2e33" : "#f1f3f5", fg: dark ? "#adb5bd" : "#495057", label: t.tabSkipped }
  };

  let activeTab = "all";
  const tabDefs = [
    { key: "all", label: `${t.tabAll} (${counts.all})` },
    { key: "success", label: `${t.tabSuccess} (${counts.success})` },
    { key: "failed", label: `${t.tabFailed} (${counts.failed})` },
    { key: "skipped", label: `${t.tabSkipped} (${counts.skipped})` }
  ];

  const tabButtons = new Map();

  const renderList = () => {
    listWrap.textContent = "";
    const filtered = activeTab === "all" ? results : results.filter((r) => r.status === activeTab);

    if (!filtered.length) {
      const empty = doc.createElementNS(HTML_NS, "div");
      empty.textContent = t.emptyList;
      Object.assign(empty.style, {
        textAlign: "center",
        padding: "28px 0",
        fontSize: "13px",
        color: dark ? "#909296" : "#868e96"
      });
      listWrap.appendChild(empty);
      return;
    }

    for (const item of filtered) {
      const row = doc.createElementNS(HTML_NS, "div");
      Object.assign(row.style, {
        padding: "9px 10px",
        borderRadius: "8px",
        marginBottom: "6px",
        backgroundColor: dark ? "#25262b" : "#f8f9fa",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: "10px"
      });

      const info = doc.createElementNS(HTML_NS, "div");
      info.style.flex = "1";
      info.style.minWidth = "0";

      const name = doc.createElementNS(HTML_NS, "div");
      name.textContent = item.title;
      Object.assign(name.style, {
        fontSize: "12.5px",
        fontWeight: "500",
        wordBreak: "break-word"
      });
      info.appendChild(name);

      if (item.detail) {
        const detail = doc.createElementNS(HTML_NS, "div");
        detail.textContent = item.detail;
        Object.assign(detail.style, {
          fontSize: "11.5px",
          marginTop: "2px",
          color: dark ? "#909296" : "#6c757d",
          wordBreak: "break-word"
        });
        info.appendChild(detail);
      }

      const style = badgeColors[item.status];
      const badge = doc.createElementNS(HTML_NS, "span");
      badge.textContent = style.label;
      Object.assign(badge.style, {
        flexShrink: "0",
        fontSize: "11px",
        fontWeight: "600",
        padding: "2px 8px",
        borderRadius: "999px",
        backgroundColor: style.bg,
        color: style.fg
      });

      row.appendChild(info);
      row.appendChild(badge);
      listWrap.appendChild(row);
    }
  };

  const updateTabs = () => {
    for (const [key, btn] of tabButtons) {
      const isActive = key === activeTab;
      Object.assign(btn.style, {
        backgroundColor: isActive ? (dark ? "#3b5bdb" : "#228be6") : (dark ? "#2c2e33" : "#f1f3f5"),
        color: isActive ? "#ffffff" : (dark ? "#c1c2c5" : "#495057")
      });
    }
  };

  for (const def of tabDefs) {
    const btn = doc.createElementNS(HTML_NS, "button");
    btn.textContent = def.label;
    Object.assign(btn.style, {
      border: "none",
      borderRadius: "6px",
      padding: "5px 10px",
      fontSize: "12px",
      fontWeight: "500",
      cursor: "pointer"
    });
    btn.addEventListener("click", () => {
      activeTab = def.key;
      updateTabs();
      renderList();
    });
    tabButtons.set(def.key, btn);
    tabBar.appendChild(btn);
  }

  dialog.appendChild(header);
  dialog.appendChild(tabBar);
  dialog.appendChild(listWrap);
  overlay.appendChild(dialog);
  doc.documentElement.appendChild(overlay);

  const closeModal = () => {
    window.removeEventListener("keydown", onKeyDown);
    overlay.remove();
  };
  const onKeyDown = (e) => {
    if (e.key === "Escape") closeModal();
  };

  closeEl.addEventListener("click", closeModal);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal();
  });
  window.addEventListener("keydown", onKeyDown);

  updateTabs();
  renderList();
}

async function downloadPDFBytes(window, url, t) {
  const res = await window.Zotero.HTTP.request("GET", url, {
    responseType: "arraybuffer",
    followRedirects: true,
    timeout: 120000
  });
  const data = new Uint8Array(res.response);
  if (data.length > 4 && data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46) {
    return data;
  }
  throw new Error(t.invalidPdf);
}

async function restoreSelectedPDFs(window) {
  const Zotero = window.Zotero;
  const PathUtils = window.PathUtils || globalThis.PathUtils;
  const IOUtils = window.IOUtils || globalThis.IOUtils;
  const t = getStrings(window);

  const selected = Zotero.getActiveZoteroPane().getSelectedItems();
  if (!selected.length) return;

  // 去重并提取父条目
  const items = [];
  const processedIds = new Set();
  for (const rawItem of selected) {
    const item = rawItem.isAttachment() ? rawItem.parentItem : rawItem;
    if (!item || !item.isRegularItem() || processedIds.has(item.id)) continue;
    processedIds.add(item.id);
    items.push(item);
  }
  if (!items.length) return;

  const toast = createToast(window);
  const results = [];
  let success = 0, skipped = 0, failed = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const title = item.getDisplayTitle();
    toast.setProgress(t.headlineRunning(i + 1, items.length));

    let missingPDF = null, hasValidPDF = false;
    for (const attId of item.getAttachments()) {
      const att = Zotero.Items.get(attId);
      if (!att || !att.isPDFAttachment()) continue;
      if (await att.fileExists()) { hasValidPDF = true; break; }
      else missingPDF = att;
    }

    if (hasValidPDF) {
      skipped++;
      results.push({ status: "skipped", title, detail: t.reasonHasLocal });
      continue;
    }
    if (!missingPDF || !missingPDF.attachmentFilename) {
      skipped++;
      results.push({ status: "skipped", title, detail: t.reasonNoMissing });
      continue;
    }

    const storageDir = PathUtils.join(Zotero.DataDirectory.dir, "storage", missingPDF.key);
    const targetPath = PathUtils.join(storageDir, missingPDF.attachmentFilename);

    try {
      const searchStr = [
        item.getField("url") || "",
        item.getField("extra") || "",
        item.getField("DOI") || "",
        item.getField("archiveLocation") || "",
        missingPDF.getField("url") || ""
      ].join(" ");

      const arxivMatch = searchStr.match(
        /(?:arxiv\.org\/(?:abs|pdf)\/|arXiv:\s*|10\.48550\/arXiv\.)([0-9]{4}\.[0-9]{4,5}(?:v[0-9]+)?|[a-z\-]+(?:\.[A-Z]{2})?\/[0-9]{7}(?:v[0-9]+)?)/i
      );

      let restored = false;
      if (arxivMatch) {
        const arxivId = arxivMatch[1];
        const urls = [
          `https://arxiv.org/pdf/${arxivId}.pdf`,
          `https://export.arxiv.org/pdf/${arxivId}.pdf`
        ];
        let lastErr = null;
        for (const url of urls) {
          try {
            log(window, `Trying: ${url}`);
            const data = await downloadPDFBytes(window, url, t);
            await IOUtils.makeDirectory(storageDir, { ignoreExisting: true });
            await IOUtils.write(targetPath, data);
            restored = true;
            log(window, `Saved to: ${targetPath}`);
            break;
          } catch (err) {
            lastErr = err;
            log(window, `Source failed (${url}): ${err.message}`, true);
          }
        }
        if (!restored && lastErr) throw lastErr;
      }

      if (!restored && typeof Zotero.Attachments.addAvailablePDF === "function") {
        const newPDF = await Zotero.Attachments.addAvailablePDF(item);
        if (newPDF && (await newPDF.fileExists())) {
          await IOUtils.makeDirectory(storageDir, { ignoreExisting: true });
          await IOUtils.move(newPDF.getFilePath(), targetPath);
          await newPDF.eraseTx();
          restored = true;
        }
      }

      if (restored) {
        success++;
        results.push({ status: "success", title, detail: "" });
      } else {
        skipped++;
        results.push({ status: "skipped", title, detail: t.reasonNoSource });
      }
    } catch (e) {
      failed++;
      log(window, `Error: ${e.message}`, true);
      results.push({ status: "failed", title, detail: e.message });
    }
  }

  toast.setDone(
    t.headlineDone(success, skipped, failed),
    t.clickHint,
    () => showReportModal(window, results, t)
  );
}