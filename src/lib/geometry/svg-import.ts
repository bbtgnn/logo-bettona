import paper from 'paper';
import type { Path } from '$lib/types';
import { fromPaperPath } from './path-codec';

/** Why a file gave no curve. A code, not a sentence: the page translates it. */
export type SvgImportError = 'unreadable' | 'no-path' | 'compound' | 'flat';

export type SvgImport =
	/** `found`: the shapes of the file, the imported one included. */
	{ ok: true; path: Path; found: number } | { ok: false; reason: SvgImportError };

/** A curve is one contour: a compound path counts as a shape of the file, but cannot be taken. */
type Shape = paper.Path | paper.CompoundPath;

/** The part of a size, or of a page, that counts as rounding. */
const ROUNDING = 1e-6;

const XLINK = 'http://www.w3.org/1999/xlink';

const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg"/>';

export async function importSvg(file: File, scope: paper.PaperScope): Promise<SvgImport> {
	return importSvgFromString(await file.text(), scope);
}

/**
 * The first shape of the file that can be a curve. Crop masks, hidden shapes and a background
 * as large as the page are not shapes of the drawing.
 */
export function importSvgFromString(svgText: string, scope: paper.PaperScope): SvgImport {
	const refused = (reason: SvgImportError): SvgImport => ({ ok: false, reason });

	const svg = parseSvg(svgText);
	if (!svg) return refused('unreadable');
	// Colours are not imported, and paper stops at a gradient that takes its own from a later one.
	svg.querySelectorAll('linearGradient, radialGradient').forEach((gradient) => gradient.remove());
	// Paper knows only the older spelling of the link; where there are both, the newer one counts.
	for (const use of svg.querySelectorAll('use[href]')) {
		use.setAttributeNS(XLINK, 'xlink:href', use.getAttribute('href')!);
	}
	writePage(svg);

	scope.activate();
	const { applyMatrix, insertItems } = scope.settings;
	let root: paper.Item | null;
	try {
		root = scope.project.importSVG(svg, {
			expandShapes: true,
			insert: false,
			onImport: hideUnseen
		});
	} catch {
		// Paper tidies up only when it gets to the end: its settings, the box it puts the file in
		// while it reads it, and the ids of the file, which only another import clears.
		Object.assign(scope.settings, { applyMatrix, insertItems });
		svg.parentElement?.remove();
		scope.project.importSVG(EMPTY_SVG, { insert: false });
		return refused('unreadable');
	}
	if (!root) return refused('no-path');

	const all = shapesIn(root);
	const page = root.children?.find((child) => child.clipMask)?.bounds;
	const drawn = page ? all.filter((shape) => !isBackground(shape, page)) : all;
	const shapes = drawn.length > 0 ? drawn : all;

	const contours = shapes.filter((shape) => shape instanceof paper.Path);
	const usable = contours.find((contour) => !isFlat(contour));
	if (usable) {
		// Flatten all transforms into absolute coordinates
		usable.applyMatrix = true;
		return { ok: true, path: fromPaperPath(usable), found: shapes.length };
	}
	if (contours.length < shapes.length) return refused('compound');
	return refused(contours.length > 0 ? 'flat' : 'no-path');
}

/**
 * The root element of an SVG file, or null for anything else. Paper is given this and never
 * the text: a text that is not markup it would take for an address, and request it.
 */
function parseSvg(text: string): SVGElement | null {
	// `trim` takes away the byte order mark too: nothing may come before an XML header.
	const document = new DOMParser().parseFromString(text.trim(), 'image/svg+xml');
	const root = document.documentElement;
	if (root.nodeName !== 'svg' || document.querySelector('parsererror')) return null;
	return root as unknown as SVGElement;
}

/**
 * Writes the page out as paper needs it to be, or a background would not look as large.
 * Paper marks the page, with a crop mask, only for a `viewBox` that hides what is outside it;
 * and it takes percentages from the size of the file, not from its `viewBox`.
 */
function writePage(svg: SVGElement): void {
	svg.setAttribute('overflow', 'hidden');
	if (!svg.getAttribute('viewBox')) {
		const size = [svg.getAttribute('width') ?? '', svg.getAttribute('height') ?? ''];
		if (size.every((side) => parseFloat(side) > 0 && !isPercentage(side))) {
			svg.setAttribute('viewBox', `0 0 ${size.map(parseFloat).join(' ')}`);
		} else {
			// Any page will do, since only percentages can fill it. Without a size it scales nothing.
			svg.removeAttribute('width');
			svg.removeAttribute('height');
			svg.setAttribute('viewBox', '0 0 1 1');
		}
	}
	for (const rect of svg.querySelectorAll('rect')) {
		const box = rect.closest('[viewBox]')?.getAttribute('viewBox') ?? '';
		const [, , width, height] = box
			.trim()
			.split(/[\s,]+/)
			.map(parseFloat);
		const sides = { x: width, width, y: height, height };
		for (const [name, side] of Object.entries(sides)) {
			const value = rect.getAttribute(name) ?? '';
			if (isPercentage(value)) rect.setAttribute(name, `${(parseFloat(value) / 100) * side}`);
		}
	}
}

const isPercentage = (length: string) => length.trim().endsWith('%');

/**
 * Paper reads `visibility`, then `display`, which shows the item again wherever the page's
 * styles make its `display` differ from its parent's, as Tailwind's do. The browser is asked
 * instead, while paper has the file in the page. A group is left alone: what it holds
 * inherits its `visibility`, or has its own.
 */
function hideUnseen(node: Element, item: paper.Item): void {
	if (/^(svg|g|switch)$/.test(node.nodeName)) return;
	if (getComputedStyle(node).visibility !== 'visible') item.visible = false;
}

/** The shapes that are seen, in the order of the file. */
function shapesIn(item: paper.Item): Shape[] {
	if (item.clipMask || !item.visible) return [];
	// `expandShapes` misses a circle or a rectangle with a crop mask of its own.
	if (item instanceof paper.Shape) return [item.toPath(false)];
	if (item instanceof paper.CompoundPath) return [item];
	if (item instanceof paper.Path) return item.segments.length > 0 ? [item] : [];
	return (item.children ?? []).flatMap(shapesIn);
}

/** Whether a shape is the rectangle of the whole page. */
function isBackground(shape: Shape, page: paper.Rectangle): boolean {
	if (!(shape instanceof paper.Path)) return false;
	if (!shape.closed || shape.segments.length !== 4 || shape.hasHandles()) return false;
	const slack = Math.max(page.width, page.height) * ROUNDING;
	const near = (a: number, b: number) => Math.abs(a - b) <= slack;
	const { bounds } = shape;
	return (
		near(bounds.left, page.left) &&
		near(bounds.right, page.right) &&
		near(bounds.top, page.top) &&
		near(bounds.bottom, page.bottom) &&
		// A diamond has the same bounds: here every point is a corner.
		shape.segments.every(
			({ point: { x, y } }) =>
				(near(x, page.left) || near(x, page.right)) && (near(y, page.top) || near(y, page.bottom))
		)
	);
}

/** Whether a shape is a point, or a horizontal or vertical line: a ring cannot bend it. */
function isFlat(path: paper.Path): boolean {
	const { width, height } = path.bounds;
	return Math.min(width, height) <= Math.max(width, height) * ROUNDING;
}
