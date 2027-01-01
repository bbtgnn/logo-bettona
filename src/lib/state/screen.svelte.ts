import { MediaQuery } from 'svelte/reactivity';

/**
 * The same as the variant `phone:` in `routes/layout.css`. A phone lying down is not one, if the
 * mark has room beside the panel; under 40rem it never has: a small phone, or a page at 400 %.
 */
export const PHONE_QUERY = '(width < 40rem) or ((width < 48rem) and (orientation: portrait))';

/** `phone.current`, reactive: a phone or a narrow window, where the panel comes from below. */
export const phone = new MediaQuery(PHONE_QUERY);

/** `still.current`, reactive: who uses the app asked the system for less movement. */
export const still = new MediaQuery('prefers-reduced-motion: reduce');
