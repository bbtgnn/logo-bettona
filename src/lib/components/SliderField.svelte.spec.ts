import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SliderField from './SliderField.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';

const props = (onchange = vi.fn(), value = 5, step = 1) => ({
	label: 'Copies',
	value,
	min: 1,
	max: 24,
	step,
	onchange,
	testid: 'copies'
});

const input = () => page.getByTestId('copies-input');

describe('SliderField', () => {
	it('shows the value in the slider and the number field', async () => {
		render(SliderField, props());
		await expect.element(page.getByText('Copies')).toBeInTheDocument();
		await expect.element(input()).toHaveValue(5);
		await expect.element(page.getByTestId('copies-slider')).toBeInTheDocument();
	});

	it('shows the stored value, not a rounded one', async () => {
		render(SliderField, props(vi.fn(), 0.125, 0.01));
		await expect.element(input()).toHaveValue(0.125);
	});

	it('a value off the slider step is not rewritten when it appears', async () => {
		const onchange = vi.fn();
		render(SliderField, props(onchange, 5.3, 0.5));
		await expect.element(page.getByTestId('copies-slider')).toBeInTheDocument();
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(onchange).not.toHaveBeenCalled();
	});

	it('typing key by key reports the whole number on Enter', async () => {
		const onchange = vi.fn();
		render(SliderField, props(onchange));
		await userEvent.clear(input());
		await userEvent.type(input(), '0.3');
		expect(onchange).not.toHaveBeenCalled();
		await userEvent.keyboard('{Enter}');
		expect(onchange).toHaveBeenCalledExactlyOnceWith(0.3);
	});

	it('an arrow reports at each press, without leaving the field', async () => {
		const onchange = vi.fn();
		const { rerender } = await render(SliderField, props(onchange));
		(input().element() as HTMLElement).focus();
		await userEvent.keyboard('{ArrowUp}');
		expect(onchange).toHaveBeenLastCalledWith(6);
		await rerender(props(onchange, 6));
		await userEvent.keyboard('{ArrowUp}');
		expect(onchange).toHaveBeenLastCalledWith(7);
		await rerender(props(onchange, 7));
		await expect.element(input()).toHaveValue(7);
		await userEvent.tab();
		expect(onchange).toHaveBeenCalledTimes(2);
	});

	it('an arrow past the limit shows the value that was kept', async () => {
		const onchange = vi.fn(); // the mark keeps 1 copy when asked for 0
		render(SliderField, props(onchange, 1));
		(input().element() as HTMLElement).focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(onchange).toHaveBeenCalledExactlyOnceWith(0);
		await expect.element(input()).toHaveValue(1);
		await userEvent.keyboard('{ArrowUp}');
		expect(onchange).toHaveBeenLastCalledWith(2);
	});

	it('an arrow after some typing reports the two together', async () => {
		const onchange = vi.fn();
		render(SliderField, props(onchange));
		await userEvent.fill(input(), '12');
		await userEvent.keyboard('{ArrowUp}');
		expect(onchange).toHaveBeenCalledExactlyOnceWith(13);
	});

	it('taking back some typing is typing too: it waits for Enter', async () => {
		const onchange = vi.fn();
		render(SliderField, props(onchange, 8));
		await userEvent.fill(input(), '812');
		// What Cmd/Ctrl+Z does in the field, without the shortcut of each system.
		const field = input().element() as HTMLInputElement;
		field.value = '82';
		field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'historyUndo' }));
		expect(onchange).not.toHaveBeenCalled();
		await userEvent.keyboard('{Escape}');
		await expect.element(input()).toHaveValue(8);
	});

	it('leaving the field reports what was typed', async () => {
		const onchange = vi.fn();
		render(SliderField, props(onchange));
		await userEvent.clear(input());
		await userEvent.type(input(), '40');
		await userEvent.tab();
		expect(onchange).toHaveBeenCalledExactlyOnceWith(40);
	});

	it('reports what was typed to whom it was typed for, when another value takes the field', async () => {
		const [first, second] = [vi.fn(), vi.fn()];
		const { rerender } = await render(SliderField, props(first));
		await userEvent.clear(input());
		await userEvent.type(input(), '40');
		await rerender(props(second));
		await userEvent.tab();
		expect(first).toHaveBeenCalledExactlyOnceWith(40);
		expect(second).not.toHaveBeenCalled();
		await userEvent.fill(input(), '12');
		await userEvent.tab();
		expect(second).toHaveBeenCalledExactlyOnceWith(12);
	});

	it('an empty field reports nothing, and shows the value again', async () => {
		const onchange = vi.fn();
		render(SliderField, props(onchange));
		await userEvent.clear(input());
		await userEvent.tab();
		expect(onchange).not.toHaveBeenCalled();
		await expect.element(input()).toHaveValue(5);
	});

	it('the slider is named by the label and moves with the keys', async () => {
		const onchange = vi.fn();
		render(SliderField, props(onchange));
		const thumb = page.getByRole('slider', { name: 'Copies' });
		await expect.element(thumb).toBeInTheDocument();
		(thumb.element() as HTMLElement).focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(onchange).toHaveBeenLastCalledWith(6);
	});

	it('five arrows move a slider five steps', async () => {
		const onchange = vi.fn((next: number): void => void view.rerender(props(onchange, next)));
		const view: Awaited<ReturnType<typeof render<typeof SliderField>>> = await render(
			SliderField,
			props(onchange, 8)
		);
		const thumb = page.getByRole('slider', { name: 'Copies' });
		(thumb.element() as HTMLElement).focus();
		for (let i = 0; i < 5; i++) await userEvent.keyboard('{ArrowRight}');
		expect(onchange).toHaveBeenLastCalledWith(13);
		expect(document.activeElement).toBe(thumb.element());
	});

	it('the unit is in the field and in what the slider says', async () => {
		const { rerender } = await render(SliderField, { ...props(vi.fn(), 12), unit: '%' });
		await expect.element(input()).toHaveAccessibleDescription('%');
		const thumb = page.getByRole('slider', { name: 'Copies' });
		await expect.element(thumb).toHaveAttribute('aria-valuetext', '12 %');
		await rerender({ ...props(vi.fn(), 20), unit: '°' });
		await expect.element(thumb).toHaveAttribute('aria-valuetext', '20°');
		await rerender({ ...props(vi.fn(), 20), unit: undefined });
		await expect.element(thumb).not.toHaveAttribute('aria-valuetext');
		await expect.element(input()).not.toHaveAttribute('aria-describedby');
	});

	describe('a value that is not kept', () => {
		const notices = () => toasts.items.map((t) => t.message);
		beforeEach(() => {
			switchLocale('en');
			for (const { id } of toasts.items) dismissToast(id);
		});
		/** A field whose setter keeps what `keep` makes of a value. */
		async function field(keep: (asked: number) => number, start = 5, step = 1) {
			const { rerender } = await render(SliderField, props(vi.fn(), start, step));
			const onchange = vi.fn((asked: number) => void rerender({ value: keep(asked) }));
			await rerender({ onchange });
			return onchange;
		}
		async function type(value: string) {
			await userEvent.fill(input(), value);
			await userEvent.keyboard('{Enter}');
			await new Promise((resolve) => setTimeout(resolve, 20));
		}

		it('is told when it was typed', async () => {
			await field((asked) => Math.max(1, asked));
			await type('0');
			expect(notices()).toEqual(['Copies: 0 is not possible, it is now 1']);
			await expect.element(input()).toHaveValue(1);
		});

		it('is told also when nothing changes, once', async () => {
			await field(() => 5);
			await type('-3');
			await userEvent.tab();
			expect(notices()).toEqual(['Copies: -3 is not possible, it is now 5']);
		});

		it('is written as the language writes it, with its unit', async () => {
			switchLocale('it');
			const { rerender } = await render(SliderField, props(vi.fn(), 1, 0.5));
			await rerender({ unit: '%', onchange: () => void rerender({ value: 2.5 }) });
			await type('0.5');
			expect(notices()).toEqual(['Copies: 0,5 % non è possibile, ora è 2,5 %']);
			switchLocale('en');
		});

		it('the same angle, written another way, is not told', async () => {
			const { rerender } = await render(SliderField, {
				...props(vi.fn(), 0),
				unit: '°',
				wraps: true
			});
			const wrap = (asked: number) => ((asked % 360) + 360) % 360;
			await rerender({ onchange: (asked: number) => void rerender({ value: wrap(asked) }) });
			for (const [asked, kept] of [
				['-45', 315],
				['400', 40]
			] as const) {
				await type(asked);
				await expect.element(input()).toHaveValue(kept);
			}
			expect(notices()).toEqual([]);
			await rerender({ onchange: () => void rerender({ value: 90 }) });
			await type('-45');
			expect(notices()).toEqual(['Copies: -45° is not possible, it is now 90°']);
		});

		it('less than a step away it is not told', async () => {
			await field(Math.floor);
			await type('8.5');
			await expect.element(input()).toHaveValue(8);
			expect(notices()).toEqual([]);
		});

		it('an arrow at the end of the range says nothing', async () => {
			await field((asked) => Math.max(1, asked), 1);
			(input().element() as HTMLElement).focus();
			await userEvent.keyboard('{ArrowDown}');
			await userEvent.tab();
			expect(notices()).toEqual([]);
		});
	});
});
