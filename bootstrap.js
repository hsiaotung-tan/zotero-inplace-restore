const MENU_ID = "zotero-inplace-pdf-restore-menuitem";
const LOG_PREFIX = "[InPlaceRestore]";

const STRINGS = {
  en: {
    menuLabel: "Restore Missing PDFs In-Place (Keep Annotations)",
    headlineRunning: "Restoring missing PDFs in-place...",
    invalidPdf: "Response is not a valid PDF",
    lineSuccess: (t) => `✓ Restored: ${t}`,
    lineSkipped: (t) => `- Skipped (no source): ${t}`,
    lineFailed: (t, err) => `✗ Failed: ${t} | ${err}`,
    headlineDone: (s, k, f) => `Done: ${s} restored | ${k} skipped | ${f} failed`
  },
  zh: {
    menuLabel: "原地补全缺失 PDF (保留批注)",
    headlineRunning: "正在原地补全缺失 PDF...",
    invalidPdf: "返回内容不是有效的 PDF",
    lineSuccess: (t) => `✓ 成功: ${t}`,
    lineSkipped: (t) => `- 跳过(未匹配源): ${t}`,
    lineFailed: (t, err) => `✗ 失败: ${t} | ${err}`,
    headlineDone: (s, k, f) => `补全完成：成功 ${s} | 跳过 ${k} | 失败 ${f}`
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
    }
  }
}

function install() {}
function uninstall() {}
function onMainWindowLoad({ window }) { addMenuToWindow(window); }
function onMainWindowUnload({ window }) {
  const el = window.document.getElementById(MENU_ID);
  if (el) el.remove();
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

  const pw = new Zotero.ProgressWindow({ closeOnClick: true });
  pw.changeHeadline(t.headlineRunning);
  pw.show();

  let success = 0, skipped = 0, failed = 0;
  const processedIds = new Set();

  for (const rawItem of selected) {
    const item = rawItem.isAttachment() ? rawItem.parentItem : rawItem;
    if (!item || !item.isRegularItem() || processedIds.has(item.id)) continue;
    processedIds.add(item.id);

    const title = item.getDisplayTitle();
    let missingPDF = null, hasValidPDF = false;

    for (const attId of item.getAttachments()) {
      const att = Zotero.Items.get(attId);
      if (!att || !att.isPDFAttachment()) continue;
      if (await att.fileExists()) { hasValidPDF = true; break; }
      else missingPDF = att;
    }

    if (hasValidPDF || !missingPDF || !missingPDF.attachmentFilename) {
      skipped++;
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
        pw.addLines([t.lineSuccess(title.slice(0, 30))]);
      } else {
        skipped++;
        pw.addLines([t.lineSkipped(title.slice(0, 25))]);
      }
    } catch (e) {
      failed++;
      log(window, `Error: ${e.message}`, true);
      pw.addLines([t.lineFailed(title.slice(0, 20), e.message)]);
    }
  }

  pw.changeHeadline(t.headlineDone(success, skipped, failed));
  pw.startCloseTimer(10000);
}