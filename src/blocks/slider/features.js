/**
 * The opt-in features, each loaded only for a slider that uses it.
 *
 * view.js loads for every visitor on a page with a slider, so code most sliders
 * never run stays out of it: the fade/flip/creative effects, the thumbnail
 * strip, marquee mode, slide links, wide-screen peek loops, the autoplay countdown,
 * free scrolling, wheel paging and slow zoom are each their own script (see webpack.config.js),
 * added to the page when a slider that needs one is about to build. A slider
 * needing none builds synchronously, exactly as before.
 *
 * Media handling stays in view.js: media can arrive after the build (a lazy
 * embed swapping in its iframe on click), so it can't be decided up front.
 *
 * PHP prints each script's versioned URL inline ahead of view.js, as
 * `window.glidepressSliderFeatureUrls`; each script, once run, leaves its
 * exports on `window.glidepressSliderFeatures`.
 *
 * Other plugins add features the same way: a script registered through the
 * `glidepress_slider_feature_urls` filter under a `vendor/name` key, loaded
 * for a slider whose config carries options under that key in `extensions`.
 * Its exports are kept apart from ours, so none can stand in for a built-in.
 */

import { EXTENSION_NAME } from './config';

/** @type {Map<string, Promise<Object>>} One load per feature, however many sliders want it. */
const loads = new Map();

/**
 * Which features a slider needs, from its sanitised config.
 *
 * @param {Object} config Output of sanitizeSwiperConfig().
 * @return {string[]} Feature names; empty for a plain slider.
 */
export function featuresFor( config ) {
	return [
		config.effect && config.effect !== 'slide' && 'effects',
		config.thumbnails && 'thumbnails',
		config.marquee && 'marquee',
		config.hashNavigation && 'hash',
		// Loop plus peek: the only config that carries a loop buffer (see config.js).
		config.loopAdditionalSlides !== undefined && 'track',
		config.autoplay?.countdown && 'countdown',
		config.freeMode && 'free',
		config.mousewheel && 'wheel',
		config.autoplay?.zoom && 'zoom',
		...Object.keys( config.extensions ?? {} ).filter(
			( name ) => window.glidepressSliderFeatureUrls?.[ name ],
		),
	].filter( Boolean );
}

/**
 * @param {string} name A feature name.
 * @return {Promise<Object>} That feature's exports.
 */
function loadFeature( name ) {
	if ( ! loads.has( name ) ) {
		loads.set(
			name,
			new Promise( ( resolve, reject ) => {
				const src = window.glidepressSliderFeatureUrls?.[ name ];

				if ( ! src ) {
					reject( new Error( `No URL for feature "${ name }"` ) );
					return;
				}

				const script = document.createElement( 'script' );
				script.src = src;
				script.onload = () =>
					resolve( window.glidepressSliderFeatures?.[ name ] ?? {} );
				script.onerror = reject;
				document.head.append( script );
			} ),
		);
	}

	return loads.get( name );
}

/**
 * Load some features, merged into one object of their exports.
 *
 * @param {string[]} names From featuresFor().
 * @return {Promise<Object>} Every export of every feature, by name.
 */
export async function loadFeatures( names ) {
	const modules = await Promise.all(
		names.map( ( name ) =>
			// A third party's failed script costs only its own feature.
			EXTENSION_NAME.test( name )
				? loadFeature( name ).catch( () => null )
				: loadFeature( name ),
		),
	);
	const extensions = {};
	const builtIn = modules.filter( ( module, index ) => {
		if ( ! EXTENSION_NAME.test( names[ index ] ) ) {
			return true;
		}
		if ( module ) {
			extensions[ names[ index ] ] = module;
		}
		return false;
	} );

	return Object.assign( {}, ...builtIn, { extensions } );
}
