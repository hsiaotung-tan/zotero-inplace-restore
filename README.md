# In-Place PDF Restorer for Zotero

[![Zotero 中文社区 · 已收录](https://zotero-chinese.com/badges/listed.svg)](https://zotero-chinese.com/plugins/)

English | [中文](README_zh.md)

A lightweight Zotero 7+ plugin that automatically re-downloads missing open-access PDFs (arXiv, public conferences, Unpaywall, and custom resolvers) directly into their original `storage/<key>/` paths—**preserving all existing highlights, annotations, and attachment records** without affecting other synced devices.

## Why This Plugin?

When you enable **Zotero Data Sync** without **File Sync** and switch to a new computer:
- Your library shows existing PDF attachment records, but double-clicking them throws a `File not found` error.
- Zotero's built-in *Find Full Text* skips these items because an attachment record already exists.
- Manually deleting the broken attachment to re-download will **wipe your annotations** and delete the attachment on your original computer on the next sync.

**In-Place PDF Restorer** solves this by fetching the PDF from public sources and silently placing it into the exact local path expected by the existing attachment record. Manually uploaded PDFs without public sources are safely skipped.

## Features

- **In-Place Restoration**: Writes downloaded PDFs directly into the original attachment's `storage/<key>/` directory and cleans up temporary records.
- **Zero Impact on Annotations & Other Devices**: Original attachment IDs remain untouched; all highlights and notes stay intact.
- **Smart Source Matching**:
  - Directly extracts arXiv IDs from `URL`, `Extra`, `DOI`, `Archive Location`, and attachment URLs (with automatic fallback to `export.arxiv.org`).
  - Falls back to Zotero's built-in *Find Full Text* (supports Unpaywall, open-access conferences, and custom resolvers such as Sci-Hub).
- **Safe Skipping**: Automatically skips items that already have local PDFs or lack public download sources.
- **Interactive UI**:
  - Displays a rounded floating toast in the bottom-right corner of the items pane (adapts to light/dark mode).
  - Click the toast to open a categorized report modal (**All / Restored / Failed / Skipped**) with detailed reasons.
- **Auto-Localized**: Defaults to English; automatically switches to Chinese when Zotero's interface language is set to Chinese.

## Installation

1. Download the latest `inplace-pdf-restorer.xpi` from the [Releases](https://github.com/hsiaotung-tan/zotero-inplace-restore/releases) page.
2. Open Zotero → **Tools** → **Plugins** (or **Add-ons**).
3. Click the gear icon in the top-right corner → **Install Plugin From File...**
4. Select the downloaded `.xpi` file.

> Compatible with Zotero 7, 8, 9, 10 and 11. Automatic updates are supported via GitHub Releases.

## Usage

1. Select one or more items in the center items pane.
2. Right-click and select **Restore Missing PDFs In-Place (Keep Annotations)**.
3. Wait for the floating toast in the bottom-right corner of the items pane to finish.
4. Click the toast to inspect the detailed list of restored, skipped, and failed items.

### Optional: Add Sci-Hub Resolver

To include Sci-Hub in the fallback search:
1. Go to **Edit** → **Settings** → **Advanced** → **Config Editor**.
2. Search for `extensions.zotero.findPDFs.resolvers`.
3. Add a custom Sci-Hub JSON resolver (replace the domain with an accessible mirror if needed):
   ```json
   [
     {
       "name": "Sci-Hub",
       "method": "GET",
       "url": "[https://sci-hub.se/](https://sci-hub.se/){doi}",
       "mode": "html",
       "selector": "#pdf",
       "attribute": "src",
       "automatic": true
     }
   ]