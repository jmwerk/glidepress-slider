/**
 * Palette colours kept as presets. A swatch picked from the theme's palette is
 * stored as its `var(--wp--preset--color--<slug>)`, so changing the palette
 * recolours the controls; a custom colour stays the value it was picked as.
 * The sidebar sits outside the canvas, where no preset is defined, so what it
 * shows (the swatch's selection, the previews) reads the colour back.
 */
import { getColorClassName, useSettings } from '@wordpress/block-editor';

const PRESET = /^var\(\s*--wp--preset--color--([\w-]+)\s*\)$/i;

const normal = ( value ) => String( value ?? '' ).replace( /\s+/g, '' ).toLowerCase();

/**
 * A palette entry's custom property, kebab-cased the way core prints it.
 *
 * @param {string} slug Palette slug.
 * @return {string} `var(--wp--preset--color--…)`.
 */
export function presetVar( slug ) {
	// getColorClassName kebab-cases the slug exactly as core's preset CSS does (accent1 → accent-1).
	const kebab = getColorClassName( 'color', slug ).replace( /^has-|-color$/g, '' );
	return `var(--wp--preset--color--${ kebab })`;
}

/**
 * The value to store for a picked colour: its preset when the palette holds it.
 *
 * @param {string}                          value   Colour as picked.
 * @param {{slug: string, color: string}[]} palette Palette, first match winning.
 * @return {string} Preset reference or the colour itself.
 */
export function toPresetColor( value, palette ) {
	const entry = palette.find( ( { color } ) => normal( color ) === normal( value ) );
	return entry ? presetVar( entry.slug ) : value;
}

/**
 * The colour a stored value shows as: a preset resolved through the palette.
 * A preset the palette no longer holds is returned as is.
 *
 * @param {string}                          value   Stored colour.
 * @param {{slug: string, color: string}[]} palette Palette.
 * @return {string} Colour.
 */
export function fromPresetColor( value, palette ) {
	if ( ! PRESET.test( String( value ?? '' ).trim() ) ) {
		return value;
	}
	const entry = palette.find( ( { slug } ) => presetVar( slug ) === normal( value ) );
	return entry ? entry.color : value;
}

/**
 * The editor's colour palette, the origins the colour picker offers: the
 * user's, then the theme's, then core's where the theme keeps it, so no colour
 * is stored as a preset the page may not define.
 *
 * @return {{slug: string, color: string}[]} Palette entries.
 */
export function usePalette() {
	const [ custom, theme, core, showCore ] = useSettings(
		'color.palette.custom',
		'color.palette.theme',
		'color.palette.default',
		'color.defaultPalette',
	);

	return [ ...( custom ?? [] ), ...( theme ?? [] ), ...( ( showCore && core ) || [] ) ];
}
