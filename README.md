# yajw.org

个人写作空间，使用 Astro 构建，发布在 GitHub Pages。

## 写作

文章放在 `posts/`，发布路径为 `/logs/`；图片放在 `posts/images/`：

```yaml
---
title: "文章标题"
date: 2026-12-20
tags: [随笔]
description: "可选摘要"
draft: false
---
```

Markdown 中用相对路径引用图片：

```markdown
![说明](./images/example.png)
```

## 本地预览

```bash
npm install
npm run dev
```

推送到 `master` 后会自动构建，并更新 `pages` 分支，发布到 https://yajw.org/。

> `pages` 分支由 GitHub Actions 生成，不要手动修改。
