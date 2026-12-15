// The PostCSS setup wp-scripts uses, plus one plugin: having this file at all
// replaces the default, so the preset and production cssnano are restated as
// wp-scripts has them. The plugin drops the parts of Swiper's core CSS for
// options config.js never lets through, from the sheet every slider page inlines.

// Resolved from wp-scripts' own dependencies, which this package does not list.
const fromScripts = ( name ) =>
	require( require.resolve( name, {
		paths: [ require.resolve( '@wordpress/scripts/package.json' ) ],
	} ) );

// cssMode is not in config.js's allowlist, and no saved markup uses Swiper's lazy preloader.
const UNUSED_SWIPER = /\.swiper-css-mode|\.swiper-lazy-preloader/;

const dropUnusedSwiper = () => ( {
	postcssPlugin: 'glidepress-drop-unused-swiper',
	Rule( rule ) {
		const kept = rule.selectors.filter( ( selector ) => ! UNUSED_SWIPER.test( selector ) );
		if ( kept.length === 0 ) {
			rule.remove();
		} else if ( kept.length < rule.selectors.length ) {
			rule.selectors = kept;
		}
	},
	AtRule: {
		keyframes( atRule ) {
			if ( atRule.params === 'swiper-preloader-spin' ) {
				atRule.remove();
			}
		},
	},
} );
dropUnusedSwiper.postcss = true;

module.exports = {
	plugins: [
		dropUnusedSwiper,
		...fromScripts( '@wordpress/postcss-plugins-preset' ),
		...( process.env.NODE_ENV === 'production'
			? [
				fromScripts( 'cssnano' )( {
					preset: [ 'default', { discardComments: { removeAll: true } } ],
				} ),
			]
			: [] ),
	],
};
