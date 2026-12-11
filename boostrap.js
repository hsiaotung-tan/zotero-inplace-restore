const MENU_ID = "zotero-inplace-pdf-restore-menuitem";

function startup({ id, version, rootURI }) {}
function shutdown() {}
function install() {}
function uninstall() {}

function onMainWindowLoad({ window }) {
  const doc = window.document;
  const itemMenu = doc.getElementById("zotero-itemmenu");
  if (!itemMenu || doc.getElementById(MENU_ID)) return;

  const menuItem = doc.createXULElement("menuitem");
  menuItem.id = MENU_ID;
  menuItem.setAttribute("label", "原地补全缺失 PDF (保留批注)");
  menuItem.addEventListener("command", () => restoreSelectedPDFs(window));
  itemMenu.appendChild(menuItem);
}

function onMainWindowUnload({ window }) {
  const menuItem = window.document.getElementById(MENU_ID);
  if (menuItem) menuItem.remove();
}

async function restoreSelectedPDFs(window) {
  const Zotero = window.Zotero;
  const selected = Zotero.getActiveZoteroPane().getSelectedItems();
  if (!selected.length) return;

  const pw = new Zotero.ProgressWindow({ closeOnClick: true });
  pw.changeHeadline("正在原地补全缺失 PDF...");
  pw.show();

  let success = 0;
  let skipped = 0;
  let failed = 0;
  const processedIds = new Set();

  for (const rawItem of selected) {
    const item = rawItem.isAttachment() ? rawItem.parentItem : rawItem;
    if (!item || !item.isRegularItem() || processedIds.has(item.id)) continue;
    processedIds.add(item.id);

    const title = item.getDisplayTitle();
    let missingPDF = null;
    let hasValidPDF = false;

    for (const attId of item.getAttachments()) {
      const att = Zotero.Items.get(attId);
      if (!att || !att.isPDFAttachment()) continue;
      if (await att.fileExists()) {
        hasValidPDF = true;
        break;
      } else {
        missingPDF = att;
      }
    }

    if (hasValidPDF || !missingPDF || !missingPDF.attachmentFilename) {
      skipped++;
      continue;
    }

    const storageDir = PathUtils.join(Zotero.DataDirectory.dir, "storage", missingPDF.key);
    const targetPath = PathUtils.join(storageDir, missingPDF.attachmentFilename);

    try {
      // 1. 优先尝试 arXiv 直连
      const searchStr = [
        item.getField("url") || "",
        item.getField("extra") || "",
        item.getField("DOI") || ""
      ].join(" ");

      const arxivMatch = searchStr.match(
        /(?:arxiv\.org\/(?:abs|pdf)\/|arXiv:\s*|10\.48550\/arXiv\.)([0-9]{4}\.[0-9]{4,5}(?:v[0-9]+)?|[a-z\-]+(?:\.[A-Z]{2})?\/[0-9]{7}(?:v[0-9]+)?)/i
      );

      let restored = false;
      if (arxivMatch) {
        const arxivId = arxivMatch[1];
        const res = await Zotero.HTTP.request("GET", `https://arxiv.org/pdf/${arxivId}.pdf`, {
          responseType: "arraybuffer",
          followRedirects: true
        });
        const data = new Uint8Array(res.response);
        if (data.length > 4 && data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46) {
          await IOUtils.makeDirectory(storageDir, { ignoreExisting: true });
          await IOUtils.write(targetPath, data);
          restored = true;
        }
      }

      // 2. 回退到 Zotero 内置查找全文（含自定义 Sci-Hub 解析器）
      if (!restored) {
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
        pw.addLines([`✓ 成功: ${title.slice(0, 35)}`]);
      } else {
        skipped++;
      }
    } catch (e) {
      failed++;
      pw.addLines([`✗ 失败: ${title.slice(0, 35)}`]);
    }
  }

  pw.changeHeadline(`补全完成：成功 ${success} | 跳过 ${skipped} | 失败 ${failed}`);
  pw.startCloseTimer(6000);
}