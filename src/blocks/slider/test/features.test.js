/**
 * The opt-in feature loader. jsdom runs no external scripts, so a test stands in
 * for one by leaving exports on the global and firing the element's load event.
 */

let featuresFor, loadFeatures;

beforeEach( () => {
	// The loader caches per feature for the page's life; each test gets a fresh page.
	jest.isolateModules( () => {
		( { featuresFor, loadFeatures } = require( '../features' ) );
	} );
	document.head.innerHTML = '';
	window.glidepressSliderFeatureUrls = {
		effects: '/f/effects.js?ver=1',
		thumbnails: '/f/thumbnails.js?ver=2',
	};
	delete window.glidepressSliderFeatures;
} );

/**
 * Run the injected script for a feature: publish its exports, then fire load.
 *
 * @param {string} name    Feature name.
 * @param {Object} exports What the script would leave on the global.
 */
function runScript( name, exports ) {
	const script = [ ...document.head.querySelectorAll( 'script' ) ].find(
		( el ) => el.src.includes( `/f/${ name }.js` ),
	);
	( window.glidepressSliderFeatures ??= {} )[ name ] = exports;
	script.dispatchEvent( new window.Event( 'load' ) );
}

describe( 'featuresFor', () => {
	it( 'needs nothing for a plain slider', () => {
		expect( featuresFor( { effect: 'slide' } ) ).toEqual(
			[],
		);
	} );

	it( 'names each feature the config calls for', () => {
		expect(
			featuresFor( {
				effect: 'fade',
				thumbnails: true,
				marquee: { speed: 4000 },
				hashNavigation: true,
			} ),
		).toEqual( [ 'effects', 'thumbnails', 'marquee', 'hash' ] );
	} );
} );

describe( 'loadFeatures', () => {
	it( 'merges the exports of every feature it loads', async () => {
		const loaded = loadFeatures( [ 'effects', 'thumbnails' ] );

		runScript( 'effects', { EFFECT_MODULES: { fade: 'Fade' } } );
		runScript( 'thumbnails', { setupThumbnails: 'setup' } );

		await expect( loaded ).resolves.toEqual( {
			EFFECT_MODULES: { fade: 'Fade' },
			setupThumbnails: 'setup',
		} );
	} );

	it( 'adds each script once, however many sliders ask for it', async () => {
		const first = loadFeatures( [ 'effects' ] );
		const second = loadFeatures( [ 'effects' ] );

		expect( document.head.querySelectorAll( 'script' ) ).toHaveLength( 1 );
		expect( document.head.querySelector( 'script' ).getAttribute( 'src' ) ).toBe(
			'/f/effects.js?ver=1',
		);

		runScript( 'effects', { EFFECT_MODULES: {} } );
		await expect( Promise.all( [ first, second ] ) ).resolves.toHaveLength(
			2,
		);
	} );

	it( 'rejects a feature PHP printed no URL for', async () => {
		await expect( loadFeatures( [ 'marquee' ] ) ).rejects.toThrow( 'marquee' );
		expect( document.head.querySelector( 'script' ) ).toBeNull();
	} );

	it( 'rejects when the script fails to load', async () => {
		const loaded = loadFeatures( [ 'effects' ] );

		document.head
			.querySelector( 'script' )
			.dispatchEvent( new window.Event( 'error' ) );

		await expect( loaded ).rejects.toBeDefined();
	} );
} );
