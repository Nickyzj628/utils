/**
 * Node.js专用导出
 * @remarks 依赖undici和node:内置模块，浏览器环境请勿导入，否则打包会报错
 */
/**
 * 把系统代理应用到全局fetch
 * @remarks 环境变量优先，其次Windows系统代理；本地地址始终直连，必须在任何请求之前调用
 */
export declare const setupSystemProxy: () => void;