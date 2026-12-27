import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import KaleidoscopeAudioSection from './KaleidoscopeAudioSection.svelte';
import { kaleidoscope, setFollowAudio } from '$lib/state/kaleidoscope.svelte';
import { setLayoutMode } from '$lib/state/layout.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

describe('KaleidoscopeAudioSection', () => {
	beforeEach(() => {
		switchLocale('en');
		setLayoutMode('kaleidoscope');
		setFollowAudio(true);
	});
	afterEach(() => {
		setFollowAudio(true);
		setLayoutMode('single');
	});

	const follow = () => page.getByRole('checkbox', { name: 'Follows the audio', exact: true });
	const hint = () => page.getByText('Audio effects do not show in the kaleidoscope.');

	it('has one switch, on: the kaleidoscope follows the audio', async () => {
		render(KaleidoscopeAudioSection);
		await expect.element(follow()).toBeChecked();
		expect(page.getByRole('checkbox').elements()).toHaveLength(1);
		expect(hint().query()).toBeNull();
	});

	it('says what is missing when it does not follow it', async () => {
		render(KaleidoscopeAudioSection);
		await userEvent.click(follow());
		expect(kaleidoscope.followAudio).toBe(false);
		await expect.element(hint()).toBeInTheDocument();
	});

	it.each(['single', 'pattern'] as const)('is not there with the %s layout', async (mode) => {
		setLayoutMode(mode);
		render(KaleidoscopeAudioSection);
		expect(page.getByRole('checkbox').query()).toBeNull();
		expect(page.getByText('Kaleidoscope').query()).toBeNull();
	});
});
