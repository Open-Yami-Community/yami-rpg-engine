/**
 * 严格语义化版本正则，匹配可选的 `v` 前缀、主/次/修订号以及预发布和构建元数据。
 */
export const SEMVER_VERSION =
	/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/;

/**
 * 将语义化版本字符串解析为各组成部分。
 *
 * @example
 * ```ts
 * parseVersion('v1.2.3-beta.1');
 * // { major: 1, minor: 2, patch: 3, prerelease: 'beta.1' }
 * ```
 * @param input 待解析的版本字符串，可带 `v` 前缀
 * @returns 解析后的版本对象；格式不合法时返回 `null`
 */
export function parseVersion(input: string): {
	/** 主版本号。 */
	major: number;
	/** 次版本号。 */
	minor: number;
	/** 修订版本号。 */
	patch: number;
	/** 预发布标识，例如 `beta.1`；没有预发布标识时为空字符串。 */
	prerelease: string;
} | null {
	const match = SEMVER_VERSION.exec(input.trim());
	if (!match) return null;
	return {
		major: Number(match[1]),
		minor: Number(match[2]),
		patch: Number(match[3]),
		prerelease: match[4] ?? ''
	};
}

function comparePrerelease(left: string, right: string): number {
	if (left === right) return 0;
	if (left === '') return 1;
	if (right === '') return -1;
	const leftParts = left.split('.');
	const rightParts = right.split('.');
	const length = Math.max(leftParts.length, rightParts.length);
	for (let index = 0; index < length; index++) {
		const a = leftParts[index];
		const b = rightParts[index];
		if (a === undefined) return -1;
		if (b === undefined) return 1;
		const aNumeric = /^\d+$/.test(a);
		const bNumeric = /^\d+$/.test(b);
		if (aNumeric && bNumeric) {
			const diff = Number(a) - Number(b);
			if (diff !== 0) return diff < 0 ? -1 : 1;
		} else if (aNumeric) {
			return -1;
		} else if (bNumeric) {
			return 1;
		} else if (a !== b) {
			return a < b ? -1 : 1;
		}
	}
	return 0;
}

/**
 * 比较两个解析后的语义化版本，遵循 SemVer 优先级规则。
 *
 * @example
 * ```ts
 * const current = parseVersion('1.2.3');
 * const next = parseVersion('1.3.0');
 * if (current && next) {
 *   compareVersions(current, next); // -1
 * }
 * ```
 * @param left 左侧版本
 * @param right 右侧版本
 * @returns 左侧小于右侧返回 `-1`，相等返回 `0`，大于返回 `1`
 */
export function compareVersions(
	left: {
		/** 主版本号。 */
		major: number;
		/** 次版本号。 */
		minor: number;
		/** 修订版本号。 */
		patch: number;
		/** 预发布标识。 */
		prerelease: string;
	},
	right: {
		/** 主版本号。 */
		major: number;
		/** 次版本号。 */
		minor: number;
		/** 修订版本号。 */
		patch: number;
		/** 预发布标识。 */
		prerelease: string;
	}
): number {
	for (const key of ['major', 'minor', 'patch'] as const) {
		const diff = left[key] - right[key];
		if (diff !== 0) return diff < 0 ? -1 : 1;
	}
	return comparePrerelease(left.prerelease, right.prerelease);
}

interface LooseVersion {
	major: number;
	minor: number | null;
	patch: number | null;
	prerelease: string;
}

function parseLoose(input: string): LooseVersion | null {
	const match =
		/^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(input);
	if (!match) return null;
	return {
		major: Number(match[1]),
		minor: match[2] === undefined ? null : Number(match[2]),
		patch: match[3] === undefined ? null : Number(match[3]),
		prerelease: match[4] ?? ''
	};
}

function fillVersion(version: LooseVersion): {
	major: number;
	minor: number;
	patch: number;
	prerelease: string;
} {
	return {
		major: version.major,
		minor: version.minor ?? 0,
		patch: version.patch ?? 0,
		prerelease: version.prerelease
	};
}

function upperBound(
	version: LooseVersion,
	operator: '^' | '~'
): { major: number; minor: number; patch: number; prerelease: string } {
	if (operator === '~') {
		if (version.minor === null)
			return { major: version.major + 1, minor: 0, patch: 0, prerelease: '' };
		return { major: version.major, minor: version.minor + 1, patch: 0, prerelease: '' };
	}
	if (version.major > 0) return { major: version.major + 1, minor: 0, patch: 0, prerelease: '' };
	if (version.minor === null) return { major: 1, minor: 0, patch: 0, prerelease: '' };
	if (version.minor > 0) return { major: 0, minor: version.minor + 1, patch: 0, prerelease: '' };
	return { major: 0, minor: 0, patch: (version.patch ?? 0) + 1, prerelease: '' };
}

function matchComparator(
	current: { major: number; minor: number; patch: number; prerelease: string },
	token: string
): boolean {
	if (token === '*' || token === 'x' || token === 'X') return true;
	const match = /^(>=|<=|>|<|=|\^|~)?(.+)$/.exec(token);
	if (!match) return false;
	const operator = match[1] ?? '=';
	const loose = parseLoose(match[2]);
	if (!loose) return false;
	const base = fillVersion(loose);
	const partial = loose.minor === null || loose.patch === null;
	switch (operator) {
		case '^':
		case '~': {
			if (compareVersions(current, base) < 0) return false;
			return compareVersions(current, upperBound(loose, operator)) < 0;
		}
		case '>=':
			return compareVersions(current, base) >= 0;
		case '>':
			return compareVersions(current, base) > 0;
		case '<=':
			return compareVersions(current, base) <= 0;
		case '<':
			return compareVersions(current, base) < 0;
		default: {
			if (!partial) return compareVersions(current, base) === 0;
			if (compareVersions(current, base) < 0) return false;
			const upper = {
				major: loose.minor === null ? loose.major + 1 : loose.major,
				minor: loose.minor === null ? 0 : loose.minor + 1,
				patch: 0,
				prerelease: ''
			};
			return compareVersions(current, upper) < 0;
		}
	}
}

/**
 * 判断版本是否满足版本范围。
 * 支持 `||` 连接多个备选范围，空格连接多个比较条件；
 * 比较运算符支持 `*` / `x` / `X`、`=`、`>`、`>=`、`<`、`<=`、`^` 与 `~`。
 *
 * @example
 * ```ts
 * satisfiesVersion('1.2.3', '^1.1.0'); // true
 * satisfiesVersion('2.0.0', '^1.1.0'); // false
 * satisfiesVersion('1.5.0', '>=1.0.0 <2.0.0'); // true
 * ```
 * @param version 待检查的版本号
 * @param range 版本范围表达式，例如 `^1.0.0` 或 `>=1.0.0 <2.0.0`
 * @returns 版本满足范围时返回 `true`
 */
export function satisfiesVersion(version: string, range: string): boolean {
	const current = parseVersion(version);
	if (!current) return false;
	const alternatives = range
		.split('||')
		.map((part) => part.trim())
		.filter((part) => part.length > 0);
	if (alternatives.length === 0) return false;
	return alternatives.some((alternative) =>
		alternative.split(/\s+/).every((token) => matchComparator(current, token))
	);
}
