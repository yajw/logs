---
title: "用 Astro 和 pages 分支重建写作空间"
description: "把站点从 Hugo 迁到 Astro：master 分支维护源稿与图片，GitHub Actions 构建后发布到 pages 分支，并继续使用 yajw.org。"
date: 2026-12-15
tags:
  - Astro
  - GitHub Pages
  - 博客搭建
---

这个写作空间刚刚完成了一次架构调整。原来的站点使用 Hugo 和 PaperMod 主题，文章放在另一个私有仓库里，通过 `repository_dispatch` 触发站点仓库构建。新架构更直接：**一个仓库、两个分支**。

- `master`：保存 Astro 项目、Markdown 文章、图片和部署配置。
- `pages`：只保存构建出来的静态站点，由 GitHub Actions 自动写入。

![从 master 到 pages，再到 yajw.org 的部署流程](./images/branch-architecture.svg)

## 为什么换成 Astro

Astro 默认输出纯静态 HTML，适合博客这类内容站点；同时它自带 Markdown 内容集合，文章和图片可以直接作为源文件提交，不需要额外的内容仓库。

和 Hugo 相比，Astro 的配置和页面模板都在 JavaScript / TypeScript 生态里，后续想加 RSS、标签、搜索或者交互组件时更顺手。这个站点目前已经包含：

- Markdown 内容集合与草稿过滤
- 首页文章列表、文章详情页和标签页
- 中文排版和自动深色模式
- RSS 与 sitemap
- GitHub Actions 自动构建并更新 `pages` 分支

## 两个分支怎么分工

`master` 是唯一需要人工维护的分支。写文章时，把 Markdown 文件和它引用的图片一起提交，例如：

```text
posts/
  2026-12-15-rebuild-with-astro.md
  images/
    branch-architecture.svg
```

文章里的图片用相对于 Markdown 文件的路径引用：

```markdown
![分支与部署流程](./images/branch-architecture.svg)
```

构建时 Astro 会处理这些图片并输出带哈希的文件名，所以不需要再单独维护 `static` 目录里的图片副本。

`pages` 分支不需要手动编辑。每次推送 `master`，工作流会运行 `npm ci` 和 `npm run build`，然后把 `dist/` 发布到这个分支。分支里的 `CNAME` 和 `.nojekyll` 也由构建产物提供，前者用来绑定 `yajw.org`，后者避免 GitHub Pages 把 Astro 下划线目录当作 Jekyll 特殊目录处理。

## 一篇文章的前置信息

文章使用 YAML frontmatter，常用字段如下：

```yaml
---
title: "文章标题"
description: "显示在列表和 RSS 里的摘要"
date: 2026-12-15
tags:
  - Astro
  - 读书
draft: false
---
```

`date` 决定文章排序；`draft` 为 `true` 时不会被发布；如果需要自定义 URL，可以增加一个 `slug` 字段。

## 继续写作

本地写作和预览只需要 Node.js 22.23.4 以上版本：

```bash
npm install
npm run dev
```

开发服务器启动后，在浏览器中打开终端提示的地址即可实时预览。确认文章无误后提交并推送到 `master`，GitHub Actions 会自动完成站点构建与部署。

如果只想先检查生产构建，可以运行：

```bash
npm run build
```

产物会生成在 `dist/` 目录中，不会提交到 `master`。

> 站点地址仍然是 [yajw.org](https://yajw.org/)。源稿和图片跟着 `master` 一起走，线上内容跟着 `pages` 走，这两件事互不干扰。
