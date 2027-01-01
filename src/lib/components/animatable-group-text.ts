import { m } from '$lib/paraglide/messages';
import type { AnimatableParam, ParamGroup } from '$lib/state/animatable-params';
import type { HiddenReason } from '$lib/state/animation';

const GROUP_NAME: Record<ParamGroup, () => string> = {
	morph: m.animate_layer_morph,
	kaleidoscope: m.composition_layout_kaleidoscope,
	audioBars: m.animate_layer_audio_bars,
	audioZones: m.animate_layer_audio_zones,
	ringWave: m.timeline_group_ring_wave
};

const HIDDEN: Record<HiddenReason, () => string> = {
	'no-arrival': m.timeline_hidden_no_arrival,
	'effect-off': m.timeline_hidden_effect_off,
	'morph-held': m.timeline_hidden_morph_held,
	'audio-left-out': m.timeline_hidden_left_out,
	layout: m.timeline_hidden_layout
};

export const groupName = (id: ParamGroup): string => GROUP_NAME[id]();
export const hiddenText = (reason: HiddenReason): string => HIDDEN[reason]();

/** What tells a param from the others of its group, under the group's name. */
export function nameInGroup(param: AnimatableParam): string {
	if (param.group === 'ringWave') return param.label;
	return (param.group === 'morph' ? param.ownerName : param.paramName) ?? param.label;
}
