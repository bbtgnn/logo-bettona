import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';

/** Tracciati is now part of Marchio: old links still lead somewhere. */
export function load() {
	redirect(307, resolve('/editor'));
}
