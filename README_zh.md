# In-Place PDF Restorer (Zotero 原地补全缺失 PDF 插件)

[![Zotero 中文社区 · 已收录](https://zotero-chinese.com/badges/listed.svg)](https://zotero-chinese.com/plugins/)

[English](README.md) | 中文

一款轻量的 Zotero 7+ 插件，用于在**开启数据同步但未开启文件同步**的场景下，自动重新下载缺失的公开 PDF（arXiv、公开会议、Unpaywall 及自定义解析源），并将其**原地写入原附件的 `storage/<key>/` 路径**——**100% 保留原有高亮与批注**，且完全不影响原电脑上的文件。

## 使用场景

当你在 Zotero 中开启了 **Sync（数据同步）** 但未开启 **File Sync（文件同步）**，更换新电脑后：
- 文献列表中仍显示 PDF 附件记录，但双击会报错 `File not found`。
- 由于附件记录已存在，Zotero 内置的「查找全文（Find Full Text）」会默认跳过这些条目。
- 如果手动删除报错的附件再重新下载，同步后会**连带抹除旧电脑上的附件以及你此前做的所有高亮和批注**。

**In-Place PDF Restorer** 会自动从公开源拉取 PDF 并静默填回原附件对应的本地路径；对于手动上传、无公开来源的 PDF 则自动跳过，保持原样。

## 核心特性

- **原地补全**：直接将下载的 PDF 写入原附件对应的 `storage/<key>/` 目录，并自动清理临时记录。
- **保留批注、不影响其他设备**：不修改原附件 ID，原有高亮与笔记完整保留，旧电脑文件不受任何影响。
- **多源智能匹配**：
  - 优先从 `URL`、`Extra`、`DOI`、`Archive Location` 及附件链接中提取 arXiv 编号直连下载（自动回退至 `export.arxiv.org`）。
  - 非 arXiv 文献自动回退至 Zotero 内置「查找全文」（支持 Unpaywall、公开会议及自定义 Sci-Hub 源）。
- **安全跳过**：本地已有文件或无公开下载源的手动上传 PDF 自动跳过。
- **交互优化**：
  - 仅在中间文献列表右下角显示圆角悬浮提示框（自动适配深浅色模式）。
  - 点击提示框可弹出分类详情列表，查看 **全部 / 成功 / 失败 / 跳过** 的具体条目与原因。
- **自动多语言**：默认英文界面，当 Zotero 显示语言为中文时自动切换为中文。

## 安装方式

1. 前往 [Releases](https://github.com/hsiaotung-tan/zotero-inplace-restore/releases) 页面下载最新的 `inplace-pdf-restorer.xpi`。
2. 打开 Zotero → **工具（Tools）** → **插件（Plugins）**。
3. 点击右上角齿轮图标 → **Install Plugin From File...**
4. 选择下载好的 `.xpi` 文件完成安装。

> 兼容 Zotero 7 / 8 / 9 / 10 / 11，支持通过 GitHub Releases 自动检测更新。

## 使用方法

1. 在中间的文献列表中选中单篇或多篇文献。
2. 右键点击 **原地补全缺失 PDF (保留批注)**。
3. 等待文献列表右下角的圆角提示框完成处理。
4. 点击提示框即可展开详情弹窗，按分类查看成功、跳过或失败的条目及具体原因。

### 可选：配置 Sci-Hub 解析源

如需在回退查找时支持 Sci-Hub：
1. 打开 **编辑（Edit）** → **设置（Settings）** → **高级（Advanced）** → **配置编辑器（Config Editor）**。
2. 搜索 `extensions.zotero.findPDFs.resolvers`。
3. 填入以下 JSON（可根据网络情况替换为可用域名）：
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