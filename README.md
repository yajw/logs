# yajw.org

个人写作空间，使用 [Astro](https://astro.build/) 构建，部署在 GitHub Pages，并通过自定义域名发布到 <https://yajw.org/>。

## 架构

仓库只有两个分支：

| 分支 | 作用 | 维护方式 |
| --- | --- | --- |
| `master` | Astro 站点源码、Markdown 文章、图片、部署配置 | 手动提交和推送 |
| `pages` | 构建产物（`dist/`） | 由 GitHub Actions 自动写入，不要手动编辑 |

数据流：

```text
push master
  → GitHub Actions（npm ci → astro build）
  → 将 dist/ 发布到 pages 分支
  → GitHub Pages 从 pages 分支读取站点
  → https://yajw.org/
```

`pages` 分支每次部署都会用一次新的提交覆盖（`force_orphan`），所以不需要在分支里解决合并冲突，也不需要保留构建历史。

## 目录结构

```text
.
├── posts/                       # 文章源稿和图片（都在 master）
│   ├── images/
│   │   └── branch-architecture.svg
│   └── 2026-12-15-rebuild-with-astro.md
├── src/
│   ├── content.config.ts        # 文章 frontmatter 校验
│   ├── layouts/BaseLayout.astro
│   ├── components/PostList.astro
│   ├── lib/posts.ts             # 排序、标签、阅读时间等工具
│   ├── pages/                   # 首页、文章页、标签页、RSS、404
│   └── styles/global.css
├── public/
│   ├── CNAME                    # yajw.org
│   ├── .nojekyll                # 关闭 GitHub Pages 的 Jekyll 处理
│   ├── favicon.svg
│   └── robots.txt
├── .github/workflows/deploy.yml
├── astro.config.mjs
└── package.json
```

## 写文章

在 `posts/` 下新建 `.md` 文件。文件名建议使用日期前缀，例如 `posts/2026-12-20-reading-notes.md`。

```yaml
---
title: "文章标题"
description: "显示在文章列表和 RSS 里的摘要"
date: 2026-12-20
tags:
  - 读书
  - 笔记
draft: false
---

正文……
```

字段说明：

- `title`、`date`：必填。`date` 用于文章排序。
- `description`：可选，显示在文章列表、文章页和 RSS 中。
- `tags`：可选，支持中文；标签页会自动生成。
- `draft`：可选，设为 `true` 时不会出现在站点和 RSS 中。
- `slug`：可选，用来覆盖默认 URL（默认使用文件名生成的 id）。
- `updated`：可选，显示最后更新时间。

图片直接和文章一起放在 `posts/` 下，并在 Markdown 中使用相对路径引用：

```markdown
![图片说明](./images/example.png)
```

构建时 Astro 会处理这些图片，并将带哈希的文件名输出到 `dist/_astro/`。不要手动修改 `pages` 分支。

## 本地开发

需要 Node.js 22.23.4 或更高版本。

```bash
npm install
npm run dev      # 启动本地开发服务器
npm run build    # 生成 dist/
npm run preview  # 预览生产构建
```

## 部署

- 推送到 `master` 会触发 [.github/workflows/deploy.yml](.github/workflows/deploy.yml)。
- 工作流安装依赖并执行 `npm run build`，然后使用 GitHub Actions 的 `GITHUB_TOKEN` 将 `dist/` 推送到 `pages` 分支。
- `pages` 分支根目录包含 `CNAME`（`yajw.org`）和 `.nojekyll`，GitHub Pages 直接读取该分支根目录。
- GitHub Pages 仓库设置应保持：**Build and deployment → Source: Deploy from a branch → `pages` / (root)**。

### 自定义域名

DNS 保持在 GitHub Pages 的地址即可：

```text
A     @     185.199.108.153
A     @     185.199.109.153
A     @     185.199.110.153
A     @     185.199.111.153
CNAME www   yajw.github.io
```

自定义域名 `yajw.org` 由仓库的 Pages 设置和 `public/CNAME` 共同指定。一个域名只能指向一个 GitHub Pages 站点，因此启用本仓库的 Pages 前，需要先从旧仓库释放 `yajw.org`。

### 当前迁移状态

- 本仓库的 GitHub Pages 发布源已设为 `pages` 分支根目录，自定义域名为 `yajw.org`，并已启用 HTTPS。
- 旧站点仓库 `yajw/writing-site` 的 `Deploy Hugo from private writing repo` 工作流已手动禁用，其 Pages 自定义域名和 `gh-pages` 分支中的 `CNAME` 文件已移除。
- `yajw.org` 的 DNS 仍指向 GitHub Pages，没有修改。
- 如需回滚，可在旧仓库重新启用部署工作流并恢复自定义域名，同时移除本仓库的 Pages 自定义域名。

## 设计说明

- 文章内容集合使用 `glob` loader，直接从仓库根目录的 `posts/` 读取 Markdown。Markdown 与图片都在 `master`，不需要额外的私有内容仓库。
- 标签、阅读时间、RSS、sitemap 都在构建时静态生成。
- 站点没有前端框架依赖，输出纯静态 HTML / CSS，适合 GitHub Pages 托管。
- `public/.nojekyll` 是必需的：Astro 会生成 `_astro/` 目录，Jekyll 默认可能会忽略以下划线开头的路径。
