/**
 * Shape divider paths and markup, as includes/Slides.php prints them.
 *
 * No strings here, so the slider bundle (the live preview) can import it
 * without claiming dividers.js, which bin/i18n-map.json maps to the slide bundle.
 * Keep in step with Slides.php.
 */

/** Paths in a 1200×120 box, filled from the bottom edge up. */
export const DIVIDER_PATHS = {
	wave: 'M0 60C300 120 900 0 1200 60V120H0Z',
	curve: 'M0 120Q600 0 1200 120Z',
	tilt: 'M0 120L1200 0V120Z',
	triangle: 'M0 120L600 20L1200 120Z',
};

/**
 * The divider colour Slides.php accepts: a hex value or a theme preset.
 *
 * @param {string} [color]
 * @return {string} The colour, or '' for the theme's base.
 */
function dividerColor( color = '' ) {
	return /^#([0-9a-f]{3}){1,2}$/i.test( color ) ||
		/^var\(--wp--preset--color--[a-z0-9-]+\)$/.test( color )
		? color
		: '';
}

/**
 * A slide's divider SVGs, byte for byte as Slides.php prints them.
 *
 * @param {Object} attrs Slide attributes.
 * @return {string} The SVGs, or ''.
 */
export function dividerMarkup( attrs ) {
	const color = dividerColor( attrs.dividerColor );
	const style = color ? ` style="color:${ color }"` : '';

	// Indexing, not array destructuring: Babel would add its helpers to the editor bundle.
	return [ 'top', 'bottom' ]
		.filter( ( edge ) => DIVIDER_PATHS[ attrs[ edge === 'top' ? 'dividerTop' : 'dividerBottom' ] ] )
		.map(
			( edge ) =>
				`<svg class="glidepress-slide__divider glidepress-slide__divider--${ edge }" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true" focusable="false"${ style }><path d="${
					DIVIDER_PATHS[ attrs[ edge === 'top' ? 'dividerTop' : 'dividerBottom' ] ]
				}" fill="currentColor"/></svg>`,
		)
		.join( '' );
}

const DELIMITER = /<!-- (\/)?wp:glidepress\/slide(?: (\{.*?\}))? (\/)?-->/g;

/**
 * Draw the dividers into serialised block markup, where Slides.php would.
 *
 * Each slide's SVGs go before the last closing tag inside its block, as PHP
 * places them. A stack follows the delimiters, so nested sliders work.
 *
 * @param {string} markup Serialised block markup.
 * @return {string} The markup with dividers.
 */
export function withDividers( markup ) {
	const open = [];
	const inserts = [];
	let match;

	DELIMITER.lastIndex = 0;
	while ( ( match = DELIMITER.exec( markup ) ) ) {
		const json = match[ 2 ];
		if ( match[ 3 ] ) {
			continue;
		}
		if ( ! match[ 1 ] ) {
			let attrs = {};
			try {
				attrs = json ? JSON.parse( json ) : {};
			} catch {}
			open.push( { attrs, start: DELIMITER.lastIndex } );
			continue;
		}
		const slide = open.pop();
		const svgs = slide && dividerMarkup( slide.attrs );
		const at = svgs ? markup.lastIndexOf( '</', match.index - 1 ) : -1;
		if ( svgs && at >= slide.start ) {
			inserts.push( [ at, svgs ] );
		}
	}

	// Splice from the end, so earlier offsets stay valid.
	return inserts
		.sort( ( a, b ) => b[ 0 ] - a[ 0 ] )
		.reduce(
			( html, insert ) =>
				html.slice( 0, insert[ 0 ] ) + insert[ 1 ] + html.slice( insert[ 0 ] ),
			markup,
		);
}
