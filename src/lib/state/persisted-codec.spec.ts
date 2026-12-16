import { describe, expect, it } from 'vitest';
import { backupKey, decodeStored, encodeEnvelope, isRecord, sameData } from './persisted-codec';

describe('decodeStored', () => {
	it('reports empty when nothing is stored', () => {
		expect(decodeStored(null, 1)).toEqual({ kind: 'empty' });
	});
	it('reads data stored at the current version', () => {
		expect(decodeStored(encodeEnvelope(1, '{"a":1}'), 1)).toEqual({
			kind: 'stored',
			from: 1,
			data: { a: 1 }
		});
	});
	it('treats a value without envelope as version 0 and runs every step in order', () => {
		const migrations = {
			0: (d: unknown) => ({ ...(d as object), b: 2 }),
			1: (d: unknown) => ({ ...(d as object), c: 3 })
		};
		expect(decodeStored('{"a":1}', 2, migrations)).toEqual({
			kind: 'stored',
			from: 0,
			data: { a: 1, b: 2, c: 3 }
		});
	});
	it('treats a missing step as identity', () => {
		expect(decodeStored('{"a":1}', 1)).toEqual({ kind: 'stored', from: 0, data: { a: 1 } });
	});
	it('treats a legacy array as version-0 data', () => {
		expect(decodeStored('[1,2]', 1)).toEqual({ kind: 'stored', from: 0, data: [1, 2] });
	});
	it('leaves data from a newer version untouched', () => {
		expect(decodeStored(encodeEnvelope(3, '{"z":true}'), 1)).toEqual({
			kind: 'stored',
			from: 3,
			data: { z: true }
		});
	});
	it('reports unreadable for invalid JSON', () => {
		expect(decodeStored('{not json', 1)).toEqual({ kind: 'unreadable' });
	});
	it('reports unreadable when a migration throws', () => {
		const migrations = {
			0: () => {
				throw new Error('boom');
			}
		};
		expect(decodeStored('{"a":1}', 1, migrations)).toEqual({ kind: 'unreadable' });
	});
});

describe('encodeEnvelope', () => {
	it('wraps the payload with its version', () => {
		expect(JSON.parse(encodeEnvelope(4, '{"x":[1]}'))).toEqual({ $version: 4, data: { x: [1] } });
	});
});

describe('sameData', () => {
	it('ignores key order', () => {
		expect(sameData({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 })).toBe(true);
	});
	it('sees value, type, length and array-order differences', () => {
		expect(sameData({ a: 1 }, { a: '1' })).toBe(false);
		expect(sameData([1, 2], [2, 1])).toBe(false);
		expect(sameData({ a: 1 }, { a: 1, b: 2 })).toBe(false);
		expect(sameData(null, {})).toBe(false);
	});
});

describe('backupKey and isRecord', () => {
	it('namespaces backups per key and label', () => {
		expect(backupKey('composition', 'v0')).toBe('bettona-backup:composition:v0');
	});
	it('accepts only plain objects', () => {
		expect(isRecord({})).toBe(true);
		expect(isRecord([])).toBe(false);
		expect(isRecord(null)).toBe(false);
		expect(isRecord('x')).toBe(false);
	});
});
