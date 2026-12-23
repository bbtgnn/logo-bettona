/**
 * Gives an SVG document the size it is meant to have (px numbers or mm lengths) while
 * its drawing keeps its own coordinates: only the root <svg> tag changes. A root without
 * a viewBox gets one from its old pixel width and height, so the drawing scales.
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
		for (const name of ['width', 'height'] as const) {
			const re = new RegExp(`(\\s${name}=")[^"]*(")`);
			out = re.test(out)
				? out.replace(re, `$1${size[name]}$2`)
				: out.replace(/\s*\/?>$/, (end) => ` ${name}="${size[name]}"${end}`);
		}
		return out;
	});
}
