---
title: "图片、Mermaid 与视频测试"
description: "检查本地图片、Mermaid 图和 YouTube 嵌入的实际效果。"
date: 2026-12-12
tags:
  - 测试
  - 图表
---

这篇文章用来检查图片、Mermaid 图和视频嵌入。

## 图片

![紫色天空下的层叠山丘](./images/test-landscape.jpg)

*测试图片：一张本地生成的抽象山景，用来检查图片优化和宽度适配。*

## Mermaid

```mermaid
flowchart TD
  A[收集一个想法] --> B{值得写下来吗？}
  B -- 是 --> C[写几条笔记]
  B -- 否 --> D[先放一放]
  C --> E[整理成文章]
  E --> F[发布]
```

再来一个序列图：

```mermaid
sequenceDiagram
  participant W as 作者
  participant R as 读者
  R->>W: 读完一篇文章
  W-->>R: 补充一点背景
  R->>W: 留下问题
```

## YouTube

下面嵌入一个测试视频（使用 youtube-nocookie 域名）：

<div class="video-embed">
  <iframe
    src="https://www.youtube-nocookie.com/embed/jNQXAC9IVRw"
    title="Me at the zoo"
    loading="lazy"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
    referrerpolicy="strict-origin-when-cross-origin"
    allowfullscreen
  ></iframe>
</div>

这里的 Mermaid 代码块在页面加载后会渲染成 SVG，视频则由 YouTube 提供播放。
