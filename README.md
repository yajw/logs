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

## 本地写作

运行 `npm run write` 启动本地服务并打开站点。页脚会出现只有本机能看到的「写作」入口，点进去可以新建或编辑文章。

写作页保存时只会修改本地的 `logs/` 文件；发布仍然需要 commit 和 push。
