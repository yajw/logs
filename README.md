# Logs

个人写作空间。

## 写作

文章放在 `logs/`，发布路径为 `/logs/`；图片放在 `logs/images/`：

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
