---
title: Vue 3 响应式系统速记
date: 2024-10-18
category: 前端
tag:
  - Vue
  - 源码
excerpt: 从 reactive、effect 到 track/trigger 的调用链，用最短的篇幅把 Vue 3 响应式主流程串起来。
---

# Vue 3 响应式系统速记

Vue 3 的响应式本质是"用 Proxy 拦截读写 + 依赖收集"。

## 三条主线

1. `reactive()` 把普通对象包成 Proxy，读写时会进入拦截器；
2. `effect()` 把副作用函数包一层，首次执行时顺带收集依赖；
3. `track` 记录"谁依赖了这个属性"，`trigger` 在属性变化时把依赖重新跑一遍。

```ts
const state = reactive({ count: 0 });

effect(() => {
  // 读取 count 时触发 track，把当前 effect 收进依赖表
  console.log(state.count);
});

state.count++; // 写入时触发 trigger，依赖重新执行
```

## 依赖表长什么样

```text
targetMap: WeakMap
  target(对象) -> Map
    key(属性名) -> Set<ReactiveEffect>
```

用 `WeakMap` 是为了在内层对象被回收时不给内存加负担。

## 三个容易踩的点

::: warning 注意
1. **解构会丢响应式**：`const { count } = state` 之后 `count` 只是普通数字，需要 `toRefs`。
2. **数组索引赋值**：Vue 3 用 Proxy 拦截，`arr[0] = 1` 是响应式的，这点和 Vue 2 不同。
3. **`ref` 会自动解包**：模板里不用写 `.value`，但 JS 里必须写。
:::

## 和 React 的差别

| 维度 | Vue 3 | React 18 |
| --- | --- | --- |
| 依赖收集 | 运行时自动 | 手动（依赖数组） |
| 更新粒度 | 组件级 | 组件级 |
| API 风格 | 响应式对象 | 不可变数据 |

一句话总结：Vue 把"依赖收集"这件脏活藏进了 Proxy，换来的是写起来更省心的心智负担。
