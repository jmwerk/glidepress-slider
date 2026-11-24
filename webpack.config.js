const path = require( 'path' );
const defaultConfig = require( '@wordpress/scripts/config/webpack.config' );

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
		'blocks/slider/thumbnails': path.resolve(
			__dirname,
			'src/blocks/slider/thumbnails.scss',
		),
		'blocks/slide/index': path.resolve(
			__dirname,
			'src/blocks/slide/index.js',
		),
		'blocks/slide/style-index': path.resolve(
			__dirname,
			'src/blocks/slide/style-index.scss',
		),
		'blocks/query/index': path.resolve(
			__dirname,
			'src/blocks/query/index.js',
		),
		'blocks/legacy/index': path.resolve(
			__dirname,
			'src/blocks/legacy/index.js',
		),
	},
};
