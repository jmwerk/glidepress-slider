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
		'acme/zoom': '/f/acme/zoom.js?ver=3',
		'acme/broken': '/f/acme/broken.js?ver=4',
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

	it( 'draws the countdown only for an autoplay that asks for it', () => {
		expect( featuresFor( { autoplay: { delay: 3000, countdown: true } } ) ).toEqual( [
			'countdown',
		] );
		expect( featuresFor( { autoplay: { delay: 3000 } } ) ).toEqual( [] );
	} );

	it( 'loads free scrolling and wheel paging only for a slider using them', () => {
		expect( featuresFor( { freeMode: { enabled: true }, mousewheel: {} } ) ).toEqual( [
			'free',
			'wheel',
		] );
		expect( featuresFor( { centeredSlides: true } ) ).toEqual( [] );
	} );

	it( 'zooms only for an autoplay that asks for it', () => {
		expect( featuresFor( { autoplay: { delay: 3000, zoom: true } } ) ).toEqual( [ 'zoom' ] );
	} );

	it( 'fills the track of a loop with peek, the one config carrying a loop buffer', () => {
		expect( featuresFor( { loop: true, loopAdditionalSlides: 1 } ) ).toEqual( [ 'track' ] );
		expect( featuresFor( { loop: true } ) ).toEqual( [] );
	} );

	it( 'adds a third-party feature only when PHP printed its URL', () => {
		expect(
			featuresFor( { extensions: { 'acme/zoom': {}, 'acme/missing': {} } } ),
		).toEqual( [ 'acme/zoom' ] );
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
			extensions: {},
		} );
	} );

	it( 'keeps third-party exports apart, and survives one failing', async () => {
		const loaded = loadFeatures( [ 'effects', 'acme/zoom', 'acme/broken' ] );

		runScript( 'effects', { EFFECT_MODULES: {} } );
		// Trying to stand in for a built-in gets it nowhere.
		runScript( 'acme/zoom', { setup: 'zoom', setupThumbnails: 'hijack' } );
		document.head
			.querySelector( 'script[src*="broken"]' )
			.dispatchEvent( new window.Event( 'error' ) );

		const features = await loaded;

		expect( features.setupThumbnails ).toBeUndefined();
		expect( features.extensions ).toEqual( {
			'acme/zoom': { setup: 'zoom', setupThumbnails: 'hijack' },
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
