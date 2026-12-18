import { isPrimitive } from "../is";

/**
 * 创建XML标签包裹的文本
 * @param tagName 标签名
 * @param content 标签内容，支持嵌套createXMLText()
 * @param props 标签属性
 * @returns `<tagName>\ncontent\n</tagName>`
 * @example
 * createXMLText("summary", "摘要内容", { updated: "xxx" }) // "<summary updated="xxx">\n摘要内容\n</summary>"
 */
export const createXMLText = (
	tagName: string,
	content: any,
	props: Record<string, any> = {},
): string => {
	const propStrs = Object.entries(props).map(
		([key, value]) => `${key}="${value}"`,
	);
	const isLengthy = isPrimitive(content) ? String(content).length > 15 : true;
	return `<${tagName}${propStrs.length > 0 ? ` ${propStrs.join(" ")}` : ""}>${isLengthy ? "\n" : ""}${content}${isLengthy ? "\n" : ""}</${tagName}>`;
};

/**
 * 转义正则表达式的元字符，使标签名可安全拼入正则
 * @param value 原始字符串
 * @returns 转义后的字符串
 */
const escapeRegExp = (value: string): string =>
	value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * 判断文本中是否包含指定XML标签（不区分大小写）
 * @param text 待检测文本
 * @param tag 目标标签名
 * @returns 检测到目标标签时返回true，否则返回false
 * @example
 * hasXMLTag("纯文本", "summary") // false
 * hasXMLTag("<summary>摘要</summary>", "summary") // true
 * hasXMLTag("<SUMMARY x=\"1\">摘要</SUMMARY>", "summary") // true
 * hasXMLTag("<summary/>", "summary") // true
 * hasXMLTag("提示：<memory>标签内的信息已按时间顺序排列", "memory") // false
 */
export const hasXMLTag = (text: string, tag: string): boolean => {
	const escaped = escapeRegExp(tag);
	// 开标签：<tag> 或 <tag attr="...">，属性中排除 /> 以避免把自闭合标签当成开标签
	const openTag = `<${escaped}(?:\\s(?:(?!\\/>)[^<>])*)?>`;
	// 自闭合标签：<tag/> 或 <tag ... />
	const selfClosingTag = `<${escaped}(?:\\s[^<>]*)?\\s*\\/>`;
	const pattern = new RegExp(
		`${openTag}[\\s\\S]*?<\\/${escaped}\\s*>|${selfClosingTag}`,
		"i",
	);
	return pattern.test(text);
};

/**
 * 提取文本中第一个匹配标签的文本内容（不区分大小写）
 * @param text 待检测文本
 * @param tag 目标标签名
 * @returns 成对标签的内容字符串；未检测到匹配的标签时返回 null
 * @remarks 采用非贪婪匹配，标签嵌套时返回最内层内容；标签内容为空时返回空字符串
 * @example
 * extractXmlTagContent("<summary>摘要</summary>", "summary") // "摘要"
 * extractXmlTagContent("<SUMMARY>摘要</SUMMARY>", "summary") // "摘要"
 * extractXmlTagContent("<summary>摘要</summary>", "foo") // null
 */
export const extractXmlTagContent = (
	text: string,
	tag: string,
): string | null => {
	const pattern = new RegExp(
		`<${escapeRegExp(tag)}(?:[^>]*)>([\\s\\S]*?)</${escapeRegExp(tag)}>`,
		"i",
	);
	// 有匹配则返回内容（内容可能为空字符串），无匹配返回 null
	const match = pattern.exec(text);
	return match ? (match[1] ?? "") : null;
};
