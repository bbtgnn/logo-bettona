import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import WorkList from './WorkList.svelte';
import { composition } from '$lib/state/composition';
import { closeStep, project, ring } from '$lib/state/fixtures/curve-project';
import { history } from '$lib/state/history.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { selectRing, selection } from '$lib/state/selection.svelte';

const order = () => composition.rings.map((r) => r.id).join('');
const line = () => page.getByTestId('ring-drop-line');
const current = () =>
	page
		.getByRole('button')
		.elements()
		.filter((b) => b.ariaCurrent === 'true');

/** Drags the row of a ring over another: on its first half or on the second. */
function dragOver(from: number, to: number, half: 'first' | 'second', end?: 'drop' | 'dragend') {
	const dataTransfer = new DataTransfer();
	const at = (type: string, index: number, clientY = 0) =>
		page
			.getByTestId(`ring-row-${index}`)
			.element()
			.dispatchEvent(
				new DragEvent(type, { dataTransfer, clientY, bubbles: true, cancelable: true })
			);
	const { top, height } = page.getByTestId(`ring-row-${to}`).element().getBoundingClientRect();
	const y = top + height * (half === 'first' ? 0.25 : 0.75);
	at('dragstart', from);
	at('dragover', to, y);
	if (end === 'drop') at('drop', to, y);
	if (end === 'dragend') at('dragend', from);
}

describe('WorkList', () => {
	beforeEach(async () => {
		await page.viewport(1280, 800);
		switchLocale('en');
		project(['a', 'b', 'c', 'd'].map((id) => ring(id, 'builtin-0')));
		selectRing(null);
	});

	it('the whole mark is the current one until a ring is pressed, and again when it is', async () => {
		render(WorkList);
		const whole = page.getByTestId('work-whole');
		await expect.element(whole).toHaveTextContent('The whole mark');
		expect(current()).toEqual([whole.element()]);
		await page.getByRole('button', { name: /^Ring 2/ }).click();
		await expect.element(whole).not.toHaveAttribute('aria-current');
		expect(current().map((b) => b.textContent)).toEqual([expect.stringMatching(/Ring 2/)]);
		await whole.click();
		expect(selection.selectedId).toBeNull();
		await expect.element(whole).toHaveAttribute('aria-current', 'true');
	});

	it('Add ring makes the new ring the current one, and no ring yet', async () => {
		render(WorkList);
		const add = page.getByTestId('rings-add');
		await expect.element(add).toHaveTextContent(/^\s*Add ring\s*$/);
		await add.click();
		await expect.element(page.getByTestId('work-new')).toHaveTextContent('New ring');
		expect(current()).toEqual([add.element()]);
		expect(order()).toBe('abcd');
	});

	it('with no rings there is only the new one', async () => {
		project([]);
		render(WorkList);
		await expect.element(page.getByTestId('work-new')).toBeVisible();
		expect(page.getByTestId('work-whole').query()).toBeNull();
	});

	describe('a ring dragged to another place', () => {
		it.each([
			[0, 2, 'first', 'bacd'],
			[0, 2, 'second', 'bcad'],
			[3, 1, 'first', 'adbc'],
			[3, 1, 'second', 'abdc']
		] as const)('from %i over the %i, on the %s half', async (from, to, half, expected) => {
			render(WorkList);
			dragOver(from, to, half);
			const row = page.getByTestId(`ring-row-${to}`).element().getBoundingClientRect();
			await expect.element(line()).toBeInTheDocument();
			const at = line().element().getBoundingClientRect();
			const middle = (at.top + at.bottom) / 2;
			expect(Math.abs(middle - (half === 'first' ? row.top : row.bottom))).toBeLessThan(4);
			dragOver(from, to, half, 'drop');
			expect(order()).toBe(expected);
			await expect.element(line()).not.toBeInTheDocument();
			closeStep();
			history.undo();
			expect(order()).toBe('abcd');
		});

		it('let go on the line, between two rows or under the last, it goes there', async () => {
			render(WorkList);
			const list = page.getByRole('list').element();
			const letGo = (on: Element) => {
				const accepted = !on.dispatchEvent(
					new DragEvent('dragover', {
						bubbles: true,
						cancelable: true,
						dataTransfer: new DataTransfer()
					})
				);
				on.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true }));
				return accepted;
			};
			dragOver(0, 1, 'second');
			expect(letGo(list)).toBe(true);
			expect(order()).toBe('bacd');
			dragOver(0, 3, 'second');
			expect(letGo(page.getByTestId('rings-add').element())).toBe(true);
			expect(order()).toBe('acdb');
		});

		it('shows no line where it would stay in its place', async () => {
			render(WorkList);
			for (const [over, half] of [
				[1, 'first'],
				[1, 'second'],
				[0, 'second'],
				[2, 'first']
			] as const) {
				dragOver(1, over, half);
				await new Promise(requestAnimationFrame);
				expect(line().query()).toBeNull();
				dragOver(1, over, half, 'drop');
			}
			expect(order()).toBe('abcd');
		});

		it('let go elsewhere, it stays, and the line goes away', async () => {
			render(WorkList);
			dragOver(0, 2, 'first', 'dragend');
			await new Promise(requestAnimationFrame);
			expect(line().query()).toBeNull();
			expect(order()).toBe('abcd');
		});
	});

	it('thirty rings scroll in a room of their own, and adding one stays in sight', async () => {
		project(Array.from({ length: 30 }, (_, i) => ring(`r${i}`, 'builtin-0')));
		render(WorkList);
		const list = page.getByRole('list').element();
		expect(list.clientHeight).toBeLessThanOrEqual(800 * 0.4);
		expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
		await expect.element(page.getByTestId('rings-add')).toBeInViewport({ ratio: 1 });
	});

	it('on a phone the chosen ring is whole beside the button that adds one', async () => {
		await page.viewport(320, 568);
		render(WorkList);
		await page.getByRole('button', { name: /^Ring 2/ }).click();
		const room = page.getByRole('list').element().getBoundingClientRect();
		await expect
			.poll(() => {
				const row = page.getByTestId('ring-row-1').element().getBoundingClientRect();
				return row.left >= room.left && row.right <= room.right;
			})
			.toBe(true);
		const add = page.getByRole('button', { name: 'Add ring' });
		expect(add.element().getBoundingClientRect().width).toBeLessThan(60);
	});

	it('on a phone it is a row, with the menu of the chosen ring only', async () => {
		await page.viewport(390, 844);
		render(WorkList);
		const top = (n: number) =>
			page.getByTestId(`ring-row-${n}`).element().getBoundingClientRect().top;
		expect(top(3)).toBe(top(0));
		await expect.element(page.getByTestId('ring-menu-1')).not.toBeVisible();
		await page.getByRole('button', { name: /^Ring 2/ }).click();
		await expect.element(page.getByTestId('ring-menu-1')).toBeVisible();
		await expect.element(page.getByTestId('ring-menu-0')).not.toBeVisible();
	});
});
