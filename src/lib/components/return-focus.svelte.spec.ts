import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { focusSoon, keepFocus, returnFocus } from './return-focus';

let box: HTMLElement;
const get = (id: string) => box.querySelector<HTMLElement>(`#${id}`)!;

beforeEach(() => {
	box = document.createElement('div');
	box.innerHTML = `
		<button id="panel" aria-controls="app-panel">Panel</button>
		<button id="near">Near</button>
		<button id="off" disabled>Off</button>
		<button id="hidden" style="display: none">Hidden</button>
		<div inert><button id="inert">Inert</button></div>`;
	document.body.append(box);
});
afterEach(() => box.remove());

describe('focusSoon', () => {
	it('goes to the first place that can take the focus', async () => {
		await focusSoon(
			() => null,
			() => get('off'),
			() => get('hidden'),
			() => get('inert'),
			() => get('near')
		);
		expect(document.activeElement).toBe(get('near'));
	});

	it('at worst goes to the button of the panel', async () => {
		const gone = get('near');
		gone.remove();
		await focusSoon(() => gone);
		expect(document.activeElement).toBe(get('panel'));
	});
});

describe('keepFocus', () => {
	it('leaves the focus where it is, if it can stay there', async () => {
		get('near').focus();
		await keepFocus(() => get('panel'));
		expect(document.activeElement).toBe(get('near'));
	});

	it.each(['goes away', 'goes off'])('moves it when its place %s', async (how) => {
		const other = document.createElement('button');
		box.append(other);
		const near = get('near') as HTMLButtonElement;
		near.focus();
		const kept = keepFocus(() => other);
		if (how === 'goes away') near.remove();
		else near.disabled = true;
		await kept;
		expect(document.activeElement).toBe(other);
	});

	it('does not give the focus to a page where nothing had it', async () => {
		(document.activeElement as HTMLElement | null)?.blur();
		await keepFocus(() => get('near'));
		expect(document.activeElement).toBe(document.body);
	});
});

describe('returnFocus', () => {
	it('goes to the opener, then to the ring, then to the first ring', async () => {
		get('near').insertAdjacentHTML(
			'afterend',
			'<button id="one" data-ring-title="one">1</button><button id="two" data-ring-title="two">2</button>'
		);
		await returnFocus(get('near'), 'two');
		expect(document.activeElement).toBe(get('near'));
		await returnFocus(document.body, 'two');
		expect(document.activeElement).toBe(get('two'));
		await returnFocus(null, 'gone');
		expect(document.activeElement).toBe(get('one'));
	});
});
