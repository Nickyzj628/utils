/**
 * 将ArrayBuffer转换为base64字符串
 * @remarks 兼容浏览器和Node.js
 */
const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
	const bytes = new Uint8Array(buffer);
	let binary = "";
	for (let i = 0; i < bytes.byteLength; i++) {
		binary += String.fromCharCode(bytes[i] as number);
	}
	return btoa(binary);
};

/**
 * 将data:URL解析为MIME类型和ArrayBuffer
 */
const parseDataUrl = (dataUrl: string): { mime: string; arrayBuffer: ArrayBuffer } => {
	const matched = /^data:([^;,]+);base64,([\s\S]*)$/.exec(dataUrl);
	if (!matched) {
		throw new Error("无效的base64图片数据");
	}

	const mime = matched[1] as string;
	const binary = atob(matched[2] as string);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return { mime, arrayBuffer: bytes.buffer as ArrayBuffer };
};

/**
 * 自定义fetch函数，用于使用自己封装的请求库读取图片
 * 必须返回符合Web标准的Response对象
 */
export type ImageFetcher = (url: string) => Promise<Response>;

/**
 * 图片压缩选项
 */
export type ImageCompressionOptions = {
	/** 压缩比率，默认0.92 */
	quality?: number;
	/**
	 * 自定义压缩函数，用于覆盖默认压缩行为
	 * @param arrayBuffer 图片的ArrayBuffer数据
	 * @param mime 图片的MIME类型
	 * @param quality 压缩质量
	 * @returns 压缩后的base64字符串
	 */
	compressor?: (
		arrayBuffer: ArrayBuffer,
		mime: string,
		quality: number,
	) => Promise<string> | string;
};

/**
 * 根据url读取图片数据
 */
const fetchImage = async (
	imageUrl: string,
): Promise<{ mime: string; arrayBuffer: ArrayBuffer }> => {
	if (!imageUrl.startsWith("http")) {
		throw new Error("图片地址必须以http或https开头");
	}

	const response = await fetch(imageUrl);
	if (!response.ok) {
		throw new Error(`获取图片失败: ${response.statusText}`);
	}

	const mime = response.headers.get("Content-Type") || "image/jpeg";
	const arrayBuffer = await response.arrayBuffer();
	return { mime, arrayBuffer };
};

/**
 * 图片地址转base64字符串
 *
 * @param imageURL 图片地址
 * @returns data:URL格式的base64字符串
 *
 * @example
 * imageUrlToBase64("https://example.com/image.jpg");
 */
export const imageURLToBase64 = async (imageURL: string): Promise<string> => {
	const { mime, arrayBuffer } = await fetchImage(imageURL);
	return `data:${mime};base64,${arrayBufferToBase64(arrayBuffer)}`;
};

/**
 * 压缩图片，输入支持url或data:URL格式的base64字符串
 *
 * @param input 图片url或base64字符串
 * @param options 可选配置
 * @param options.quality 压缩比率，默认0.92
 * @param options.compressor 自定义压缩函数，用于覆盖默认压缩行为
 * @returns data:URL格式的base64字符串
 *
 * @example
 * // 压缩base64
 * const base64 = await imageUrlToBase64("https://example.com/image.jpg");
 * const compressed = await compressImage(base64);
 *
 * @example
 * // 压缩url
 * compressImage("https://example.com/image.jpg", { quality: 0.8 });
 *
 * @example
 * // 自定义压缩方法
 * import sharp from "sharp";
 * compressImage(base64, {
 *   quality: 0.8,
 *   compressor: async (buffer, mime, quality) => {
 *     const output = await sharp(Buffer.from(buffer))
 *       .toFormat(mime === "image/png" ? "png" : "jpeg", { quality })
 *       .toBuffer();
 *     return `data:${mime};base64,${output.toString("base64")}`;
 *   }
 * });
 */
export const compressImage = async (
	input: string,
	options: ImageCompressionOptions = {},
): Promise<string> => {
	const { quality = 0.92, compressor } = options;

	const { mime, arrayBuffer } = input.startsWith("data:")
		? parseDataUrl(input)
		: await fetchImage(input);

	// 如果提供了自定义压缩函数，则优先用它（是否支持input的格式，由调用方决定）
	if (compressor) {
		return await compressor(arrayBuffer, mime, quality);
	}

	// 浏览器环境：使用OffscreenCanvas压缩
	if (typeof OffscreenCanvas !== "undefined") {
		// OffscreenCanvas仅支持压缩JPEG/PNG，其余格式原样返回
		if (mime !== "image/jpeg" && mime !== "image/png") {
			return `data:${mime};base64,${arrayBufferToBase64(arrayBuffer)}`;
		}

		let bitmap: ImageBitmap | null = null;

		try {
			const blob = new Blob([arrayBuffer], { type: mime });
			bitmap = await createImageBitmap(blob);

			const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
			const ctx = canvas.getContext("2d");
			if (!ctx) {
				throw new Error("无法获取OffscreenCanvas context");
			}

			ctx.drawImage(bitmap, 0, 0);
			bitmap.close();
			bitmap = null;

			// OffscreenCanvas使用convertToBlob获取压缩后的图片
			const compressedBlob = await canvas.convertToBlob({
				type: mime,
				quality: quality,
			});

			// 将Blob转换为base64
			const compressedArrayBuffer = await compressedBlob.arrayBuffer();
			const base64 = arrayBufferToBase64(compressedArrayBuffer);
			return `data:${mime};base64,${base64}`;
		} catch {
			// OffscreenCanvas压缩失败，返回原始base64
			bitmap?.close();
			const base64 = arrayBufferToBase64(arrayBuffer);
			return `data:${mime};base64,${base64}`;
		}
	}

	// 没有可用的压缩方式，直接返回原始base64
	const base64 = arrayBufferToBase64(arrayBuffer);
	return `data:${mime};base64,${base64}`;
};
