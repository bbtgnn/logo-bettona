import { describe, it, expect, beforeEach } from 'vitest';
import paper from 'paper';
import type { Path } from '$lib/types';
import { importSvgFromString, type SvgImport } from './svg-import';

let scope: paper.PaperScope;

beforeEach(() => {
	scope = new paper.PaperScope();
	scope.setup(new paper.Size(1, 1));
});

const simpleSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <path d="M 0 0 L 50 100 L -50 100 Z"/>
</svg>`;

// expandShapes:true converts rect/circle to paths, so use a defs-only SVG to test no-path case
const noPathSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <defs><style>.cls-1{fill:red}</style></defs>
</svg>`;

function imported(result: SvgImport): Path {
	if (!result.ok) throw new Error(`refused: ${result.reason}`);
	return result.path;
}

describe('importSvgFromString', () => {
	it('extracts a path from a valid SVG', () => {
		const path = imported(importSvgFromString(simpleSvg, scope));
		expect(path.cmds.length).toBeGreaterThan(0);
		expect(path.crds.length).toBeGreaterThan(0);
	});

	it('refuses an SVG with no paths', () => {
		const result = importSvgFromString(noPathSvg, scope);
		expect(result).toEqual({ ok: false, reason: 'no-path' });
	});

	it('refuses malformed input', () => {
		const result = importSvgFromString('not valid svg at all <<<', scope);
		expect(result).toEqual({ ok: false, reason: 'unreadable' });
	});

	it('refuses an empty string', () => {
		const result = importSvgFromString('', scope);
		expect(result).toEqual({ ok: false, reason: 'unreadable' });
	});

	it('refuses an SVG with multiple subpaths (compound path)', () => {
		const multiSubpathSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <path d="M 0,0 L 10,0 Z M 20,20 L 30,20 Z"/>
</svg>`;
		const result = importSvgFromString(multiSubpathSvg, scope);
		expect(result).toEqual({ ok: false, reason: 'compound' });
	});

	it('path commands only contain valid values', () => {
		const path = imported(importSvgFromString(simpleSvg, scope));
		const validCmds = new Set(['M', 'L', 'Q', 'C', 'Z']);
		for (const cmd of path.cmds) {
			expect(validCmds.has(cmd)).toBe(true);
		}
	});

	it('crds array has the correct length for the commands', () => {
		const path = imported(importSvgFromString(simpleSvg, scope));

		const coordsPerCmd: Record<string, number> = { M: 2, L: 2, Q: 4, C: 6, Z: 0 };
		const expectedLen = path.cmds.reduce((sum, cmd) => sum + coordsPerCmd[cmd], 0);
		expect(path.crds.length).toBe(expectedLen);
	});
});

describe('which shape is imported', () => {
	const svg = (body: string) =>
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;
	const XLINK = 'xmlns:xlink="http://www.w3.org/1999/xlink"';
	const C = '<path d="M0 50 C 20 10, 40 10, 50 50"/>';
	const C_PATH: Path = { cmds: ['M', 'C'], crds: [0, 50, 20, 10, 40, 10, 50, 50] };
	const LETTER = '<path d="M0 0 L40 0 L40 40 Z M10 5 L30 5 L30 25 Z"/>';
	const PAGE = '<rect width="100" height="100" fill="#fff"/>';
	const MASK =
		'<defs><clipPath id="crop"><rect x="5" y="5" width="60" height="60"/></clipPath></defs>';

	it.each([
		['text', 'una nota privata'],
		['HTML', '<html><body><p>ciao</p></body></html>'],
		['HTML that is not XML', '<!doctype html><p>ciao<br>'],
		['a cut SVG', '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L10'],
		['a cut SVG with a whole path', `<svg xmlns="http://www.w3.org/2000/svg">${C}<g>`]
	])('unreadable: %s', (_, text) => {
		expect(importSvgFromString(text, scope)).toEqual({ ok: false, reason: 'unreadable' });
	});

	it.each([
		['no-path', 'nothing drawn', ''],
		['no-path', 'only text', '<text x="10" y="50">Bettona</text>'],
		['no-path', 'an empty path', '<path d=""/>'],
		['compound', 'one path with two contours', LETTER],
		['compound', 'two contours on a background', PAGE + LETTER],
		['compound', 'two contours and a line', '<path d="M0 5 H100"/>' + LETTER],
		['flat', 'a horizontal line', '<path d="M0 50 H100"/>'],
		['flat', 'a vertical line', '<line x1="50" y1="0" x2="50" y2="100"/>'],
		['flat', 'a point', '<path d="M10 10 L10 10"/>']
	])('%s: %s', (reason, _, body) => {
		expect(importSvgFromString(svg(body), scope)).toEqual({ ok: false, reason });
	});

	it.each([
		['the first of two paths', C + '<path d="M0 0 L10 20 L20 0"/>', 2],
		['the first that is not flat', '<path d="M0 50 H100"/>' + C, 2],
		['the first with one contour', LETTER + C, 2],
		['inside a crop mask', `${MASK}<g clip-path="url(#crop)">${C}</g>`, 1],
		['a masked path alone', MASK + C.replace('<path', '<path clip-path="url(#crop)"'), 1],
		[
			'with the mask set by a CSS class',
			`<style>.crop-by-class{clip-path:url(#crop)}</style>${MASK}<g class="crop-by-class">${C}</g>`,
			1
		],
		[
			'before a circle with a mask of its own',
			`${MASK}${C}<circle cx="50" cy="50" r="40" clip-path="url(#crop)"/>`,
			2
		],
		['after a hidden path', '<path display="none" d="M0 0 L10 20 L20 0"/>' + C, 1],
		['after a hidden group', '<g style="display:none"><circle r="9"/></g>' + C, 1],
		['on a background', PAGE + C, 1],
		[
			'painted with a gradient that takes its colours from a later one',
			`<defs>
				<linearGradient id="a" ${XLINK} xlink:href="#b"/>
				<linearGradient id="b"><stop stop-color="red"/><stop offset="1"/></linearGradient>
			</defs>${C.replace('<path', '<path fill="url(#a)"')}`,
			1
		],
		['placed by a use', `<defs>${C.replace('<path', '<path id="c"')}</defs><use href="#c"/>`, 1],
		[
			'placed by a use with both spellings, of which the newer counts',
			`<defs>${C.replace('<path', '<path id="c"')}<path id="d" d="M0 0 L10 20 L20 0"/></defs>
			<use ${XLINK} xlink:href="#d" href="#c"/>`,
			1
		],
		['on a background drawn as a path', '<path d="M0 0H100V100H0V0Z" fill="#fff"/>' + C, 1]
	])('takes the shape: %s', (_, body, found) => {
		expect(importSvgFromString(svg(body), scope)).toEqual({ ok: true, path: C_PATH, found });
	});

	describe('on a background', () => {
		const FULL = '<rect width="100%" height="100%"/>';
		const BOX = 'viewBox="0 0 100 100"';
		const file = (root: string, body: string) =>
			`<svg xmlns="http://www.w3.org/2000/svg" ${root}>${body}</svg>`;

		it.each([
			['in a file with a size and no viewBox', 'width="100px" height="100px"', PAGE],
			['in percentages', 'viewBox="0 0 200 100"', FULL],
			['in percentages, with a size and no viewBox', 'width="200" height="100"', FULL],
			['in percentages, with a size in percentages', 'width="50%" height="50%"', FULL],
			['in percentages, with no size at all', '', FULL],
			['with an overflow attribute', `${BOX} overflow="visible"`, PAGE],
			['with an overflow style', `${BOX} style="overflow:visible"`, PAGE],
			['with an overflow rule', BOX, `<style>svg{overflow:visible}</style>${PAGE}`]
		])('takes the shape: %s', (_, root, background) => {
			const result = importSvgFromString(file(root, background + C), scope);
			expect(result).toEqual({ ok: true, path: C_PATH, found: 1 });
		});

		it('takes the shape at the size of the file, not of its viewBox', () => {
			const root = `width="50" height="50" ${BOX}`;
			const result = importSvgFromString(file(root, FULL + C), scope);
			const crds = C_PATH.crds.map((n) => n / 2);
			expect(result).toEqual({ ok: true, path: { cmds: C_PATH.cmds, crds }, found: 1 });
		});

		it('reads the percentages of a page that does not start from zero', () => {
			const full = '<rect x="-50%" y="-50%" width="100%" height="100%"/>';
			const result = importSvgFromString(file('viewBox="-50 -50 100 100"', full + C), scope);
			const crds = C_PATH.crds.map((n) => n + 50);
			expect(result).toEqual({ ok: true, path: { cmds: C_PATH.cmds, crds }, found: 1 });
		});
	});

	it('takes a circle with a crop mask of its own', () => {
		const circle = '<circle cx="50" cy="50" r="40" clip-path="url(#crop)"/>';
		const result = importSvgFromString(svg(MASK + circle), scope);
		expect(result).toMatchObject({ ok: true, found: 1 });
		const { cmds, crds } = imported(result);
		expect(cmds).toEqual(['M', 'C', 'C', 'C', 'C', 'Z']);
		expect(crds.slice(0, 2)).toEqual([10, 50]);
	});

	it.each([
		['an attribute', '<path visibility="hidden" d="M0 0 L10 20 L20 0"/>'],
		['a style', '<circle style="visibility:hidden" cx="9" cy="9" r="9"/>'],
		['its group', '<g visibility="hidden"><path d="M0 0 L10 20 L20 0"/></g>'],
		[
			'a masked path',
			`${MASK}<path visibility="hidden" clip-path="url(#crop)" d="M0 0 L9 9 L20 0"/>`
		]
	])('skips a shape made invisible by %s, in a page with the styles of the app', (_, hidden) => {
		// Tailwind's own rule: with it paper takes the children of <svg> for shown again.
		const style = document.createElement('style');
		style.textContent = 'svg { display: block }';
		document.head.append(style);
		try {
			const result = importSvgFromString(svg(hidden + C), scope);
			expect(result).toEqual({ ok: true, path: C_PATH, found: 1 });
		} finally {
			style.remove();
		}
	});

	it('takes a rectangle as large as the page when there is nothing else', () => {
		const result = importSvgFromString(svg(PAGE), scope);
		expect(result).toMatchObject({ ok: true, found: 1 });
		expect(imported(result).cmds).toEqual(['M', 'L', 'L', 'L', 'L', 'Z']);
	});

	it('does not take a diamond that touches the page on every side for a background', () => {
		const diamond = '<path d="M50 0 L100 50 L50 100 L0 50 Z"/>';
		const result = importSvgFromString(svg(diamond + C), scope);
		expect(result).toMatchObject({ ok: true, found: 2 });
		expect(imported(result).crds.slice(0, 2)).toEqual([50, 0]);
	});

	it('reads a file with a byte order mark and an XML header', () => {
		const text = `\uFEFF<?xml version="1.0" encoding="UTF-8"?>\n${svg(C)}`;
		expect(importSvgFromString(text, scope)).toEqual({ ok: true, path: C_PATH, found: 1 });
	});

	describe('after a file that stops paper', () => {
		const BROKEN = svg(`<defs><path id="left" d="M0 0 L10 20 L20 0"/></defs><polygon points=""/>`);

		beforeEach(() => {
			const result = importSvgFromString(BROKEN, scope);
			expect(result).toEqual({ ok: false, reason: 'unreadable' });
		});

		it('the next one keeps its transforms', () => {
			const moved = svg(`<g transform="translate(5 5)">${C}</g>`);
			const { crds } = imported(importSvgFromString(moved, scope));
			expect(crds).toEqual([5, 55, 25, 15, 45, 15, 55, 55]);
		});

		it('the next one does not find the shapes of the broken one', () => {
			const result = importSvgFromString(svg(`<use ${XLINK} xlink:href="#left"/>`), scope);
			expect(result).toEqual({ ok: false, reason: 'no-path' });
		});

		it('nothing is left in the page', () => {
			expect(document.body.querySelector('svg')).toBeNull();
		});
	});
});
