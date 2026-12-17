/** The first of `make(from)`, `make(from + 1)`… that is not already taken. */
export function freeName(make: (n: number) => string, taken: Iterable<string>, from = 1): string {
	const names = new Set(taken);
	let n = from;
	while (names.has(make(n))) n += 1;
	return make(n);
}
