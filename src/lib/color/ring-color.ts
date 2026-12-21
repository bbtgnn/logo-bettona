/** The colour a ring is drawn in: its exception, or the colour the scheme gave it. */
export function resolveRingColor(ring: { color: string; colorOverride?: string | null }): string {
	return ring.colorOverride ?? ring.color;
}
