import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AnimateParamMenu from './AnimateParamMenu.svelte';
import { scrubTo, setLayerEnabled } from '$lib/state/animation';
import { project, ring } from '$lib/state/fixtures/curve-project';
import { withoutHistory } from '$lib/state/history.svelte';
import { setGlobalRotation } from '$lib/state/kaleidoscope.svelte';
import { keyframes } from '$lib/state/keyframes.svelte';
import { setLayoutMode } from '$lib/state/layout.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const ROTATION = 'kaleidoscope.globalRotation';
const group = (id: string) => page.getByTestId(`timeline-group-${id}`);
const item = (id: string) => page.getByTestId(`timeline-param-${id}`);

function reset() {
	switchLocale('en');
	project([ring('a', 'builtin-0', 'builtin-1'), ring('b', 'builtin-0')]);
	withoutHistory(() => {
		setLayoutMode('single');
		setLayerEnabled('morph', true);
		setLayerEnabled('audioBars', false);
		setLayerEnabled('audioZones', false);
		setGlobalRotation(0);
		scrubTo(0);
	});
}

async function open(onadded = vi.fn()) {
	render(AnimateParamMenu, { onadded });
	await userEvent.click(page.getByRole('button', { name: '+ Animate parameter' }));
	return onadded;
}

describe('AnimateParamMenu', () => {
	beforeEach(reset);
	afterEach(reset);

	it('has the parameters by group, and says why a group would show nothing', async () => {
		await open();
		await expect.element(group('morph')).toHaveTextContent('Morph');
		await expect.element(group('morph')).not.toHaveAttribute('data-disabled');
		for (const [id, name, reason] of [
			['kaleidoscope', 'Kaleidoscope', 'only with the Kaleidoscope layout'],
			['audioBars', 'Audio wave', 'effect off'],
			['audioZones', 'Audio zones', 'effect off']
		]) {
			await expect.element(group(id)).toHaveAttribute('data-disabled');
			await expect.element(group(id)).toHaveTextContent(name);
			await expect.element(group(id)).toHaveTextContent(reason);
		}
		expect(group('ringWave').query()).toBeNull();
	});

	it('the morph on hold says so, and can still be added', async () => {
		setLayerEnabled('audioZones', true);
		const onadded = await open();
		await expect.element(group('morph')).toHaveTextContent('on hold: an audio effect is on');
		await expect.element(group('morph')).not.toHaveAttribute('data-disabled');
		await userEvent.click(group('morph'));
		await userEvent.click(item('ring.a.morphT'));
		expect(onadded).toHaveBeenCalledOnce();
		expect(keyframes.tracks['ring.a.morphT'].enabled).toBe(true);
	});

	it('says that no ring has an arrival shape', async () => {
		project([ring('b', 'builtin-0')]);
		await open();
		await expect.element(group('morph')).toHaveAttribute('data-disabled');
		await expect.element(group('morph')).toHaveTextContent('no ring has an arrival shape');
	});

	it('puts the chosen parameter in the timeline, as it is, at the playhead', async () => {
		setLayoutMode('kaleidoscope');
		setGlobalRotation(120);
		scrubTo(0.4);
		const onadded = await open();
		await userEvent.click(group('kaleidoscope'));
		await userEvent.click(item(ROTATION));
		const { enabled, keyframes: kfs } = keyframes.tracks[ROTATION];
		expect(enabled).toBe(true);
		expect(kfs.map((k) => [k.time, k.value])).toEqual([[0.4, 120]]);
		expect(onadded).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ id: ROTATION }),
			kfs[0].id
		);
		await expect.element(group('kaleidoscope')).not.toBeInTheDocument();
	});

	it('calls the parameters of a ring by its name', async () => {
		project([{ ...ring('a', 'builtin-0', 'builtin-1'), name: 'Petals' }]);
		await open();
		await userEvent.click(group('morph'));
		await expect.element(item('ring.a.morphT')).toHaveTextContent('Petals');
	});

	it('a parameter already in the timeline is checked, and cannot be chosen again', async () => {
		setLayoutMode('kaleidoscope');
		keyframes.addKeyframe(ROTATION, { time: 0, value: 10 });
		keyframes.setTrackEnabled(ROTATION, true);
		await open();
		await userEvent.click(group('kaleidoscope'));
		await expect.element(item(ROTATION)).toHaveAttribute('aria-checked', 'true');
		await expect.element(item(ROTATION)).toHaveAttribute('data-disabled');
		await expect.element(item('kaleidoscope.scale')).toHaveAttribute('aria-checked', 'false');
	});
});
