import { describe, expect, it } from 'vitest';
import { coverOthers } from './cover-others';

describe('coverOthers', () => {
	it('makes inert what is beside, up to the panel, and frees only that', () => {
		const page = document.createElement('div');
		page.innerHTML = `
			<p id="outside"></p>
			<div id="app-panel">
				<nav id="nav"></nav>
				<div id="branch"><p id="beside"></p><p id="before" inert></p><aside id="cover"></aside></div>
			</div>`;
		document.body.append(page);
		const inert = () => [...page.querySelectorAll('[inert]')].map((e) => e.id);
		const uncover = coverOthers(page.querySelector<HTMLElement>('#cover')!);
		expect(inert()).toEqual(['nav', 'beside', 'before']);
		if (uncover) uncover();
		expect(inert()).toEqual(['before']);
		page.remove();
	});

	it('touches nothing out of a panel', () => {
		const page = document.createElement('div');
		page.innerHTML = '<p></p><aside></aside>';
		document.body.append(page);
		coverOthers(page.querySelector('aside')!);
		expect(document.querySelector('[inert]')).toBeNull();
		page.remove();
	});
});
