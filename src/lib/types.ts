export type Path = {
	cmds: ('M' | 'L' | 'Q' | 'C' | 'Z')[];
	crds: number[];
};

export type WaveState = {
	amplitude: number; // 0..1, fraction of the template width
	crests: number; // integer >= 1, number of periods along the petal
	phase: number; // radians
};

export type WaveConfig = {
	crests: number; // integer >= 1, periods along the petal
	amplitudeGain: number; // band energy (0..1) → wave amplitude scaling
	phaseSpeed: number; // rad/sec, travel speed of the wave
};

export type ZoneIntensity = { bass: number; mid: number; treble: number };
export type ZoneDrive = {
	bassPush: number; // outermost: radial-out magnitude
	midPush: number; // middle: tangential widen (drives radial too, ratio internal)
	trebleRetract: number; // innermost: steady inward magnitude
	trebleVibrate: number; // innermost: signed tangential oscillation
};
export type EnvelopeParams = { attack: number; release: number };
export type AudioZonesConfig = {
	defaultIntensity: ZoneIntensity;
};

/** Everything a ring has except its two shapes. */
export type RingBase = {
	id: string;
	name?: string; // etichetta autore; vuoto/assente → fallback posizionale "Anello N"
	incrementOverride?: number | null; // null/assente = eredita composition.ringIncrement
	copiesOverride?: number | null; // null/assente = eredita composition.copies
	ringHeightOverride?: number | null; // null/absent = inherits composition.ringHeight
	color: string; // the colour the scheme gave the ring
	colorOverride?: string | null; // null/absent = follows the colour scheme
	morphT: number;
	wave?: WaveState | null; // transient; stripped from persistence. absent/null → no wave
	waveConfig?: WaveConfig | null; // null/absent = inherit global AudioBarsConfig default
	zoneConfig?: ZoneIntensity | null; // persisted; null = inherit global default
	zoneDrive?: ZoneDrive | null; // transient; stripped from persistence
};

/** A ring with its shapes and its height in hand: what the geometry draws. */
export type DrawableRing = RingBase & {
	ringHeight: number;
	templatePath: Path | null;
	secondaryTemplatePath: Path | null;
};

/**
 * A ring as stored: it refers to library curves by id. No arrival curve = no morph; an id
 * the library does not have gives no shape.
 */
export type Ring = RingBase & { curveId: string | null; arrivalCurveId: string | null };

export type MonochromePalette = {
	primary: string;
	secondary: string;
	background: string;
};

export type FullPalette = {
	colors: string[];
};

export type ColorMode = 'monochrome' | 'palette';

export type ColorModeState = {
	mode: ColorMode;
	palette: number;
};

export type AspectRatio = '1:1' | '3:4' | '4:3' | '4:5' | '5:4' | '9:16' | '16:9';

export type Composition = {
	baseRadius: number;
	ringIncrement: number;
	copies: number; // globale: numero di copie della curva attorno al cerchio (default 8)
	ringHeight: number; // the mark's ring height; a ring may make an exception
	/** Only in saves older than the tela, whose first value comes from here (tela.svelte.ts). */
	aspectRatio?: AspectRatio;
	rings: Ring[];
	monochromePalettes: MonochromePalette[];
	fullPalettes: FullPalette[];
};

/** The rings carry their own resolved height, so the mark's height is not needed here. */
export type DrawableComposition = Omit<Composition, 'rings' | 'ringHeight' | 'aspectRatio'> & {
	rings: DrawableRing[];
};

export type PathLibraryEntry = {
	id: string;
	name: string;
	createdAt: number;
	path: Path;
	// Built-in default curves are author-provided and cannot be deleted by the user.
	builtin?: boolean;
	// Per-curve grid editor options; absent ⇒ DEFAULT_GRID_OPTIONS.
	gridOptions?: GridOptions;
};

/** The square of the curve's own plane that the points editor shows and the grid divides. */
export type Frame = { x: number; y: number; side: number };

export type GridOptions = {
	visible: boolean;
	snap: boolean;
	density: number;
	/** Absent: fitted to the curve. */
	frame?: Frame;
};

export const DEFAULT_GRID_OPTIONS: GridOptions = { visible: true, snap: false, density: 8 };

export type PathLibrary = {
	entries: PathLibraryEntry[];
};
