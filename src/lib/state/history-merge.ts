import { isRecord, sameData } from './persisted-codec';

/**
 * How undo and redo put a step back without erasing what is not in it (another tab's
 * write, edits made during playback): only the step's own difference is applied to the
 * store's current value.
 */

type JsonObject = Record<string, unknown>;
type Identified = JsonObject & { id: string };

const has = (object: JsonObject, key: string) => Object.prototype.hasOwnProperty.call(object, key);

// A path's `cmds` and `crds` are parallel arrays: mixing two versions would break it.
function isPath(value: JsonObject): boolean {
	return has(value, 'cmds') && has(value, 'crds');
}

function isIdentifiedList(value: unknown): value is Identified[] {
	return (
		Array.isArray(value) &&
		value.every((item) => isRecord(item) && typeof item.id === 'string') &&
		new Set(value.map((item) => item.id)).size === value.length
	);
}

function isAnonymousList(value: unknown): value is JsonObject[] {
	return Array.isArray(value) && value.every((item) => isRecord(item) && !has(item, 'id'));
}

function mergeObjects(current: JsonObject, from: JsonObject, to: JsonObject): JsonObject {
	const result = { ...current };
	for (const key of Object.keys(from)) {
		if (!has(to, key)) delete result[key];
		else if (!sameData(from[key], to[key])) {
			result[key] = applyChange(current[key], from[key], to[key]);
		}
	}
	for (const key of Object.keys(to)) {
		if (!has(from, key)) result[key] = to[key];
	}
	return result;
}

/** Puts `item` right after the item with id `previousId`, or at the start without one. */
function insertAfter(list: Identified[], previousId: string | undefined, item: Identified): void {
	list.splice(list.findIndex(({ id }) => id === previousId) + 1, 0, item);
}

function mergeById(current: Identified[], from: Identified[], to: Identified[]): Identified[] {
	const fromById = new Map(from.map((item) => [item.id, item]));
	const toById = new Map(to.map((item) => [item.id, item]));

	const kept = current
		.filter(({ id }) => !fromById.has(id) || toById.has(id))
		.map((item) => {
			const before = fromById.get(item.id);
			return before ? (applyChange(item, before, toById.get(item.id)) as Identified) : item;
		});

	let result = kept;
	const commonBefore = from.filter(({ id }) => toById.has(id));
	const commonAfter = to.filter(({ id }) => fromById.has(id));
	if (commonBefore.some(({ id }, i) => id !== commonAfter[i].id)) {
		const keptById = new Map(kept.map((item) => [item.id, item]));
		result = to.flatMap(({ id }) => keptById.get(id) ?? []);
		kept.forEach((item, i) => {
			if (!toById.has(item.id)) insertAfter(result, kept[i - 1]?.id, item);
		});
	}

	const present = new Set(result.map(({ id }) => id));
	to.forEach((item, i) => {
		if (fromById.has(item.id) || present.has(item.id)) return;
		const previous = to.slice(0, i).findLast(({ id }) => present.has(id));
		insertAfter(result, previous?.id, item);
		present.add(item.id);
	});
	return result;
}

/**
 * Returns `current` with the `from` → `to` difference applied. Inputs are parsed JSON and
 * are never mutated; the result may share parts with them. Objects merge by key, lists
 * of items with an `id` by id, equally long lists of other objects by index; anything
 * else that changed becomes `to`.
 */
export function applyChange(current: unknown, from: unknown, to: unknown): unknown {
	if (sameData(from, to)) return current;
	if (isRecord(current) && isRecord(from) && isRecord(to)) {
		return [current, from, to].some(isPath) ? to : mergeObjects(current, from, to);
	}
	if (isIdentifiedList(current) && isIdentifiedList(from) && isIdentifiedList(to)) {
		return mergeById(current, from, to);
	}
	if (
		isAnonymousList(current) &&
		isAnonymousList(from) &&
		isAnonymousList(to) &&
		current.length === from.length &&
		from.length === to.length
	) {
		return current.map((item, i) => applyChange(item, from[i], to[i]));
	}
	return to;
}
