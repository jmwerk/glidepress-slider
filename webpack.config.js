const path = require( 'path' );
const defaultConfig = require( '@wordpress/scripts/config/webpack.config' );

// The opt-in features: each its own script, which features.js adds to the page only for a
// slider that uses it. Each assigns its exports to `window.glidepressSliderFeatures[name]`
// rather than going through webpack's chunk loading, whose runtime in view.js would cost
// about as much as the split saves.
const FEATURES = [ 'effects', 'thumbnails', 'marquee', 'hash', 'track', 'countdown', 'free', 'wheel', 'zoom' ];
const featureEntries = Object.fromEntries(
	FEATURES.map( ( name ) => [
		`blocks/slider/features/${ name }`,
		{
			import: path.resolve( __dirname, `src/blocks/slider/${ name }.js` ),
			library: { type: 'window', name: [ 'glidepressSliderFeatures', name ] },
		},
	] ),
);

// @wordpress/scripts auto-discovery only picks up JS entry points from block.json.
// SCSS entries (style-index.scss, etc.) must be declared explicitly so they are
// compiled and emitted as the CSS files referenced in each block.json.
//
// `blocks/legacy/index` has no block.json of its own: it registers the 1.x
// block names for backwards compatibility and is enqueued from PHP.
module.exports = {
	...defaultConfig,
	entry: {
		'blocks/slider/index': path.resolve(
			__dirname,
			'src/blocks/slider/index.js',
		),
		'blocks/slider/view': path.resolve(
			__dirname,
			'src/blocks/slider/view.js',
		),
		'blocks/slider/style-index': path.resolve(
			__dirname,
			'src/blocks/slider/style-index.scss',
		),
		'blocks/slider/effects': path.resolve(
			__dirname,
			'src/blocks/slider/effects.scss',
		),
		'blocks/slider/thumbnails': path.resolve(
			__dirname,
			'src/blocks/slider/thumbnails.scss',
		),
		'blocks/slider/pagination': path.resolve(
			__dirname,
			'src/blocks/slider/pagination.scss',
		),
		'blocks/slider/pause-button': path.resolve(
			__dirname,
			'src/blocks/slider/pause-button.scss',
		),
		'blocks/slider/countdown': path.resolve(
			__dirname,
			'src/blocks/slider/countdown.scss',
		),
		'blocks/slide/index': path.resolve(
			__dirname,
			'src/blocks/slide/index.js',
		),
		'blocks/slide/style-index': path.resolve(
			__dirname,
			'src/blocks/slide/style-index.scss',
		),
		'blocks/overlay/index': path.resolve(
			__dirname,
			'src/blocks/overlay/index.js',
		),
		'blocks/overlay/style-index': path.resolve(
			__dirname,
			'src/blocks/overlay/style-index.scss',
		),
		'blocks/query/index': path.resolve(
			__dirname,
			'src/blocks/query/index.js',
		),
		'blocks/legacy/index': path.resolve(
			__dirname,
			'src/blocks/legacy/index.js',
		),
		...featureEntries,
	},
};
