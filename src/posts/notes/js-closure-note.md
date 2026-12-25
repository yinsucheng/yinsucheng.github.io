---
title: 理解 JavaScript 的闭包就是理解作用域链
date: 2025-12-28
category: 原子笔记
tag:
  - JavaScript
  - 闭包
excerpt: 闭包不是"返回函数的函数"，而是"一个函数带着它被创建时的作用域链"。
sticky: false
---

## 一句话

闭包 = 函数 + 它被创建时所能访问的所有变量。

```js
function createCounter() {
  let count = 0
  return function () {
    count++          // 这个 count 来自 createCounter 的作用域
    return count
  }
}

const counter = createCounter()
counter() // 1
counter() // 2
```

`counter` 就是一个闭包：它绑定了 `createCounter` 调用帧里的 `count` 变量，即使 `createCounter` 已经执行完毕。

### 记忆锚点

> 每次调用 `createCounter` 都会创建**一个新的闭包**，带着**自己的** `count`。

```
createCounter() → 作用域1 → count = 0
  └─ 返回的函数 → 闭包 → count（指向作用域1的 count）
```
