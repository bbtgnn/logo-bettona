/**
 * Gives an SVG document the size it is meant to have (px numbers or mm lengths) while
 * its drawing keeps its own coordinates: only the root <svg> tag changes. A root without
 * a viewBox gets one from its old pixel width and height, so the drawing scales. The
 * drawing was made at whole pixels (A4 is 424 × 600), a hair off the exact proportion:
 * preserveAspectRatio="none" stretches it by that hair so a background reaches every edge.
 */
export function setSvgSize(svg: string, size: { width: string; height: string }): string {
	return svg.replace(/<svg\b[^>]*>/, (tag) => {
		const attr = (name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
		let out = tag;
		if (attr('viewBox') === undefined) {
			const w = Number.parseFloat(attr('width') ?? '');
			const h = Number.parseFloat(attr('height') ?? '');
			if (Number.isFinite(w) && Number.isFinite(h)) {
				out = out.replace(/\s*\/?>$/, (end) => ` viewBox="0 0 ${w} ${h}"${end}`);
			}
		}
		const values = { ...size, preserveAspectRatio: 'none' };
		for (const name of ['width', 'height', 'preserveAspectRatio'] as const) {
			const re = new RegExp(`(\\s${name}=")[^"]*(")`);
			out = re.test(out)
				? out.replace(re, `$1${values[name]}$2`)
				: out.replace(/\s*\/?>$/, (end) => ` ${name}="${values[name]}"${end}`);
		}
		return out;
	});
}
