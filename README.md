# utils

男生自用全新前端工具库，浏览器侧0依赖

## 安装到你的项目里

```bash
# npm
npm install @nickyzj2023/utils

# yarn
yarn add @nickyzj2023/utils

# pnpm
pnpm add @nickyzj2023/utils

```

## 使用方式

```typescript
import { fetcher, to } from "@nickyzj2023/utils";

const api = fetcher("https://api.example.com");

const [error, data] = await to(
  api.get<Blog>("/blogs/hello-world")
);
if (error) {
  console.log(error);
  return;
}

console.log(data);
```

## Node.js专用函数

以下能力依赖`undici`和Node内置模块，**不要在浏览器项目中导入，否则打包会报错**

```typescript
import { setupSystemProxy } from "@nickyzj2023/utils/node";

// 把系统代理/环境变量代理应用到全局fetch，需在任何请求之前调用
setupSystemProxy();
```