import { MediaQuery } from 'svelte/reactivity';

/** The same as the variant `phone:` in `routes/layout.css`: a phone lying down is not one. */
export const PHONE_QUERY = '(width < 48rem) and (orientation: portrait)';

/** `phone.current`, reactive: an upright phone, where the panel comes from below. */
export const phone = new MediaQuery(PHONE_QUERY);
