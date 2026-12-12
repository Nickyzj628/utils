/**
 * Node.js专用导出
 * @remarks 依赖undici和node:内置模块，浏览器环境请勿导入，否则打包会报错
 */
/**
 * 把系统代理应用到全局fetch
 * @remarks 环境变量 > Windows系统代理
 */
export declare const setupSystemProxy: () => "direct" | "env" | "system";