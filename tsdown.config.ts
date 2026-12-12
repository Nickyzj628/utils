import { defineConfig } from "tsdown";

const shared = {
	outDir: "dist",
	format: "esm",
	dts: true,
	minify: true,
	outputOptions: { codeSplitting: false },
} as const;

export default defineConfig([
	{
		...shared,
		// 浏览器/Node都可用
		entry: { index: "src/index.ts" },
		// 第一个配置负责清理dist，后面的不要重复清理
		clean: true,
	},
	{
		...shared,
		// 仅Node可用，含undici等Node专用依赖
		entry: { node: "src/node/index.ts" },
		clean: false,
	},
]);
