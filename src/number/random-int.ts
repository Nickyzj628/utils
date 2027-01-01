/**
 * 在指定闭区间内生成随机整数
 *
 * @param min - 最小值（含）
 * @param max - 最大值（含）
 * @param secure - 是否启用真随机（基于globalThis.crypto.getRandomValues，浏览器/Node通用），默认false
 *
 * @example
 * randomInt(1, 10);       // 1 <= x <= 10
 * randomInt(1, 10, true); // 使用密码学安全随机数
 */
export const randomInt = (min: number, max: number, secure = false) => {
	if (!secure) {
		return Math.floor(Math.random() * (max - min + 1)) + min;
	}

	if (!Number.isInteger(min) || !Number.isInteger(max)) {
		throw new RangeError("min和max必须为整数");
	}
	if (min > max) {
		throw new RangeError("min不能大于max");
	}

	const range = max - min + 1;
	if (range === 1) {
		return min;
	}
	if (!Number.isSafeInteger(range)) {
		throw new RangeError("范围超出安全整数上限");
	}

	// 拒绝采样：丢弃无法被range整除的尾部值并重抽，消除取模偏差
	// 例：随机源范围0~9、目标0~2（range=3）时，limit=9，抽到9就重抽，确保0/1/2概率完全均等
	if (range <= 0x1_0000_0000) {
		const limit = Math.floor(0x1_0000_0000 / range) * range;
		const buffer = new Uint32Array(1);
		let value = 0;
		do {
			globalThis.crypto.getRandomValues(buffer);
			value = buffer[0] ?? 0;
		} while (value >= limit);
		return min + (value % range);
	}

	// range大于2^32（4,294,967,296，约42.9亿）时才会走到这里，如10位以上大整数、大跨度毫秒时间戳等
	// 单个Uint32最多表示2^32个数，所以拼出53位无符号整数（高位取21位，低位取32位）再做拒绝采样
	const maxSafeRange = 0x20_0000_0000_0000;
	const limit = Math.floor(maxSafeRange / range) * range;
	const buffer = new Uint32Array(2);
	let value = 0;
	do {
		globalThis.crypto.getRandomValues(buffer);
		const high = (buffer[0] ?? 0) & 0x1f_ffff;
		const low = buffer[1] ?? 0;
		value = high * 0x1_0000_0000 + low;
	} while (value >= limit);
	return min + (value % range);
};
