/**
 * Pure codec for persisted stores: the versioned envelope every saved value is
 * wrapped in, the migration chain that upgrades older data, and the helpers the
 * store uses to decide when an automatic rewrite needs a backup first.
 *
 * Stored shape: `{"$version": <int>, "data": <payload>}`. Anything else that parses
 * as JSON is data saved before versioning existed, i.e. version 0.
 */

/** Converts data stored at version `n` to version `n + 1`. */
export type Migration = (data: unknown) => unknown;

/** `migrations[n]` upgrades version `n` to `n + 1`; a missing step is the identity. */
export type Migrations = Readonly<Record<number, Migration>>;

export type Decoded =
	| { kind: 'empty' }
	| { kind: 'unreadable' }
	/**
	 * `from` is the version the data was saved at (0 = no envelope). `data` is already
	 * upgraded to the current version when `from < version`, left as is otherwise.
	 */
	| { kind: 'stored'; from: number; data: unknown };

const BACKUP_PREFIX = 'bettona-backup';

export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEnvelope(value: unknown): value is { $version: number; data: unknown } {
	return (
		isRecord(value) &&
		Number.isInteger(value.$version) &&
		(value.$version as number) >= 0 &&
		Object.prototype.hasOwnProperty.call(value, 'data')
	);
}

export function decodeStored(
	raw: string | null,
	version: number,
	migrations: Migrations = {}
): Decoded {
	if (raw === null) return { kind: 'empty' };
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return { kind: 'unreadable' };
	}
	const from = isEnvelope(parsed) ? parsed.$version : 0;
	let data = isEnvelope(parsed) ? parsed.data : parsed;
	try {
		for (let step = from; step < version; step++) {
			const migrate = migrations[step];
			if (migrate) data = migrate(data);
		}
	} catch {
		return { kind: 'unreadable' };
	}
	return { kind: 'stored', from, data };
}

/** Wraps an already-serialized payload, so callers never stringify twice. */
export function encodeEnvelope(version: number, dataJson: string): string {
	return `{"$version":${version},"data":${dataJson}}`;
}

/** Deep equality of JSON values that ignores object key order. */
export function sameData(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (Array.isArray(a) || Array.isArray(b)) {
		if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
		return a.every((item, i) => sameData(item, b[i]));
	}
	if (!isRecord(a) || !isRecord(b)) return false;
	const keys = Object.keys(a);
	if (keys.length !== Object.keys(b).length) return false;
	return keys.every(
		(key) => Object.prototype.hasOwnProperty.call(b, key) && sameData(a[key], b[key])
	);
}

export function backupKey(key: string, label: string): string {
	return `${BACKUP_PREFIX}:${key}:${label}`;
}
