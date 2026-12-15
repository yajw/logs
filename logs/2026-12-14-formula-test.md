---
title: "公式测试：最小二乘与高斯分布"
description: "测试行内公式、独立公式，以及公式与代码的混排。"
date: 2026-12-14
tags:
  - 测试
  - 数学
---

这篇短文章用来检查数学公式的渲染效果。下面的内容只是几组常见公式，没有特别的论述。

## 行内公式

在线性回归中，样本通常写成 $x_i \in \mathbb{R}^d$，目标写成 $y_i \in \mathbb{R}$。我们想找一组参数 $\theta$，使预测 $\hat{y}_i = \theta^\top x_i$ 接近真实值。

## 最小二乘

把所有样本堆成矩阵 $X \in \mathbb{R}^{n \times d}$ 和向量 $y \in \mathbb{R}^n$，最小二乘目标可以写成：

$$
\min_{\theta} \; \|X\theta - y\|_2^2
$$

对 $\theta$ 求导并令其为零，得到正规方程：

$$
X^\top X \theta = X^\top y
$$

当 $X^\top X$ 可逆时，其解为：

$$
\hat{\theta} = (X^\top X)^{-1} X^\top y
$$

也可以把目标函数和梯度写在一起：

$$
\begin{aligned}
\mathcal{L}(\theta) &= \frac{1}{2}\|X\theta - y\|_2^2 \\
\nabla_\theta \mathcal{L}(\theta) &= X^\top (X\theta - y)
\end{aligned}
$$

## 高斯分布

一维高斯分布的概率密度函数是：

$$
p(x) = \frac{1}{\sigma\sqrt{2\pi}} \exp\left(-\frac{(x-\mu)^2}{2\sigma^2}\right)
$$

其中 $\mu$ 是均值，$\sigma > 0$ 是标准差。二维独立高斯分布的密度函数则是两个一维密度的乘积。

## 一段计算

下面用 NumPy 计算正规方程的解，并与 `numpy.linalg.lstsq` 的结果比较：

```python
import numpy as np

rng = np.random.default_rng(42)
X = rng.normal(size=(200, 3))
y = X @ np.array([1.5, -2.0, 0.5]) + rng.normal(scale=0.1, size=200)

theta = np.linalg.solve(X.T @ X, X.T @ y)
theta_lstsq, *_ = np.linalg.lstsq(X, y, rcond=None)

print(np.allclose(theta, theta_lstsq))
```

这里的结果只用于测试公式与代码是否能在同一篇文章里正常排版。
