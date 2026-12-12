import { execFileSync } from "node:child_process";
import { EnvHttpProxyAgent, setGlobalDispatcher } from "undici";

const hasEnvProxy = () => {
	return ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"].some(
		(key) => process.env[key] || process.env[key.toLowerCase()],
	);
};

const withScheme = (s: string) => (/^\w+:\/\//.test(s) ? s : `http://${s}`);

const parseProxyOverride = (override: string | undefined) => {
	const entries: string[] = [];
	for (const item of (override ?? "").split(";")) {
		const entry = item.trim();
		if (!entry) {
			continue;
		}
		if (entry.toLowerCase() === "<local>") {
			entries.push("localhost", "127.0.0.1", "::1");
			continue;
		}
		// <-loopback>表示连本机也走代理，与本地直连约定冲突，不采纳
		if (entry.startsWith("<")) {
			continue;
		}
		// undici只认"*"和"*.域名"，"10.*"这类规则会被当普通域名匹配不到
		if (entry.indexOf("*", 1) !== -1) {
			continue;
		}
		entries.push(entry);
	}
	return entries;
};

const getSystemProxy = () => {
	const readWindows = () => {
		const key = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings";
		const get = (name: string) => {
			try {
				const out = execFileSync("reg", ["query", key, "/v", name], { encoding: "utf8" });
				return out.match(new RegExp(`${name}\\s+REG_\\w+\\s+(.+)`))?.[1]?.trim();
			} catch {
				return undefined;
			}
		};

		if (get("ProxyEnable") !== "0x1") {
			return;
		}

		const server = get("ProxyServer");
		if (!server) {
			return;
		}

		let httpProxy: string, httpsProxy: string;
		if (server.includes("=")) {
			// "http=127.0.0.1:7890;https=127.0.0.1:7890;socks=..."
			const entries = new Map<string, string>();
			for (const part of server.split(";")) {
				const [scheme, address] = part.split("=");
				const key = scheme?.trim().toLowerCase();
				const value = address?.trim();
				if (key && value) {
					entries.set(key, value);
				}
			}
			// 老版本Windows只写"http=..."，此时http/https共用同一地址
			const http = entries.get("http") ?? entries.get("https");
			const https = entries.get("https") ?? entries.get("http");
			httpProxy = http ? withScheme(http) : "";
			httpsProxy = https ? withScheme(https) : "";
		} else {
			httpProxy = httpsProxy = withScheme(server);
		}

		const noProxy = [
			"localhost",
			"127.0.0.1",
			"::1",
			...parseProxyOverride(get("ProxyOverride")),
			// 传了noProxy会让undici忽略环境变量里的NO_PROXY，这里手动合并
			...(process.env.no_proxy ?? process.env.NO_PROXY ?? "").split(/[,\s;]+/),
		]
			.filter(Boolean)
			.filter((item, index, list) => {
				return list.indexOf(item) === index;
			})
			.join(",");

		return { httpProxy, httpsProxy, noProxy };
	};

	try {
		if (process.platform === "win32") {
			return readWindows();
		}
	} catch {
		// 其他情况就当没有系统代理
	}
};

/**
 * 把系统代理应用到全局fetch
 * @remarks 环境变量 > Windows系统代理
 */
export const setupSystemProxy = () => {
	if (hasEnvProxy()) {
		setGlobalDispatcher(new EnvHttpProxyAgent());
		return "env";
	}

	const sys = getSystemProxy();
	if (sys?.httpProxy || sys?.httpsProxy) {
		setGlobalDispatcher(new EnvHttpProxyAgent(sys));
		return "system";
	}

	return "direct";
};
