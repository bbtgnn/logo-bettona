import { describe, expect, it } from 'vitest';
import { setSvgSize } from './svg-size';

describe('setSvgSize', () => {
	it('sizes the root and adds a viewBox from its old pixel size', () => {
		const svg =
			'<svg width="424" height="600" xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>';
		const out = setSvgSize(svg, { width: '210mm', height: '297mm' });
		const root = out.match(/<svg\b[^>]*>/)![0];
		expect(root).toContain('width="210mm"');
		expect(root).toContain('height="297mm"');
		expect(root).toContain('viewBox="0 0 424 600"');
		expect(out).toContain('<rect width="10" height="10"/>');
	});

	it('keeps an existing viewBox', () => {
		const svg =
			'<svg width="600" height="600" viewBox="0 0 600 600" xmlns="http://www.w3.org/2000/svg"></svg>';
		const out = setSvgSize(svg, { width: '1080', height: '1080' });
		expect(out.match(/viewBox=/g)).toHaveLength(1);
		expect(out).toContain('viewBox="0 0 600 600"');
		expect(out).toContain('width="1080" height="1080"');
	});

	it('adds width and height when the root has none', () => {
		const out = setSvgSize('<svg viewBox="0 0 10 20"></svg>', { width: '1', height: '2' });
		expect(out).toBe('<svg viewBox="0 0 10 20" width="1" height="2"></svg>');
	});
});
