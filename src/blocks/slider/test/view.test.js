/**
 * Unit tests for the frontend runtime's DOM handling.
 *
 * Swiper is mocked: what is worth testing here is everything the plugin does
 * *around* it — deciding whether to initialise at all, repairing 1.x markup,
 * removing responsively-hidden slides before Swiper ever counts them, and
 * restoring what it borrowed. Swiper's own behaviour is covered by the
 * end-to-end suite, in a real browser where it can actually lay anything out.
 */

const instances = [];

jest.mock( 'swiper', () => {
	return {
		__esModule: true,
		default: class SwiperMock {
			constructor( el, params ) {
				this.el = el;
				this.params = params;
				this.destroyed = false;
				this.handlers = {};
				// Swiper settles on its opening slide while it builds.
				this.realIndex = params.initialSlide ?? 0;
				this.slides = [
					...el.querySelectorAll(
						':scope > .swiper-wrapper > .swiper-slide',
					),
				];
				this.keyboard = { enabled: false, enable() {}, disable() {} };
				this.autoplay = { running: false, start() {}, stop() {} };
				el.swiper = this;
				instances.push( this );
			}

			// Swiper keeps every handler registered for an event, and several
			// parts of the runtime hang their cleanup off `destroy`; storing
			// one per name would silently drop all but the last.
			on( name, handler ) {
				( this.handlers[ name ] ??= [] ).push( handler );
			}

			emit( name ) {
				this.handlers[ name ]?.forEach( ( handler ) => handler() );
			}

			// The runtime only ever destroys with Swiper's style cleanup on,
			// which strips the whole attribute off every slide — the author's
			// own styles included, which is what it restores from its snapshot
			// afterwards.
			destroy() {
				this.slides.forEach( ( slide ) =>
					slide.removeAttribute( 'style' ),
				);

				this.destroyed = true;
				this.handlers.destroy?.forEach( ( handler ) => handler() );
			}

			loopFix() {}
			updateAutoHeight() {}
		},
	};
} );

jest.mock( 'swiper/modules', () => ( {
	A11y: 'A11y',
	Autoplay: 'Autoplay',
	EffectCreative: 'EffectCreative',
	EffectFade: 'EffectFade',
	EffectFlip: 'EffectFlip',
	Keyboard: 'Keyboard',
	Navigation: 'Navigation',
	Pagination: 'Pagination',
} ) );

/**
 * jsdom implements no matchMedia, and the runtime asks for the device tier and
 * the reduced-motion preference at init.
 *
 * @param {Object} [matches] Query substring to matched-state.
 */
function stubMatchMedia( matches = {} ) {
	window.matchMedia = jest.fn( ( query ) => ( {
		matches: Object.entries( matches ).some(
			( [ fragment, value ] ) => query.includes( fragment ) && value,
		),
		addEventListener: jest.fn(),
		removeEventListener: jest.fn(),
	} ) );
}

const CONFIG = JSON.stringify( {
	effect: 'slide',
	speed: 300,
	slidesPerView: 1,
	spaceBetween: 20,
} );

/**
 * @param {Object} options
 * @param {string} [options.config] Value for data-swiper-config.
 * @param {string} [options.slides] Markup for the slides.
 * @param {string} [options.extra]  Extra attributes on the block root.
 * @return {HTMLElement} The block root, already in the document.
 */
function renderSlider( { config = CONFIG, slides, extra = '' } = {} ) {
	const body = slides ?? '<div class="swiper-slide">A</div>';

	document.body.innerHTML = `
		<div class="glidepress-slider glidepress-slider--slide"
			data-swiper-config='${ config }' ${ extra }>
			<div class="swiper"><div class="swiper-wrapper">${ body }</div></div>
			<button class="glidepress-slider__prev"></button>
			<button class="glidepress-slider__next"></button>
			<div class="glidepress-slider__pagination"></div>
		</div>`;

	return document.querySelector( '.glidepress-slider' );
}

let initSliders;

beforeEach( () => {
	jest.resetModules();
	instances.length = 0;
	document.body.innerHTML = '';
	stubMatchMedia();
	( { initSliders } = require( '../view' ) );
} );

describe( 'initialisation', () => {
	it( 'initialises a slider once', () => {
		const el = renderSlider();

		initSliders();

		expect( instances ).toHaveLength( 1 );
		expect( el.dataset.glidepressSliderReady ).toBe( 'true' );
	} );

	it( 'does not initialise the same slider twice', () => {
		renderSlider();

		initSliders();
		initSliders();

		expect( instances ).toHaveLength( 1 );
	} );

	it( 're-scans on the refresh event for late-injected content', () => {
		renderSlider();
		initSliders();

		// Themes that inject content after load are told to fire this.
		document.body.insertAdjacentHTML(
			'beforeend',
			`<div class="glidepress-slider" data-swiper-config='${ CONFIG }'>
				<div class="swiper"><div class="swiper-wrapper">
					<div class="swiper-slide">B</div>
				</div></div>
			</div>`,
		);
		document.dispatchEvent(
			new window.CustomEvent( 'glidepress-slider:refresh' ),
		);

		expect( instances ).toHaveLength( 2 );
	} );

	it( 'ignores a slider with no config attribute', () => {
		document.body.innerHTML =
			'<div class="glidepress-slider"><div class="swiper"><div class="swiper-wrapper"></div></div></div>';

		expect( () => initSliders() ).not.toThrow();
		expect( instances ).toHaveLength( 0 );
	} );

	it( 'ignores a slider whose config is not valid JSON', () => {
		renderSlider( { config: '{ not json' } );

		expect( () => initSliders() ).not.toThrow();
		expect( instances ).toHaveLength( 0 );
	} );

	it( 'ignores a slider with no .swiper viewport', () => {
		document.body.innerHTML = `<div class="glidepress-slider" data-swiper-config='${ CONFIG }'></div>`;

		expect( () => initSliders() ).not.toThrow();
		expect( instances ).toHaveLength( 0 );
	} );

	it( 'gives an unnamed slider a localised fallback label', () => {
		// A region with an empty name is worse than a generic one.
		const el = renderSlider();

		initSliders();

		expect( el.getAttribute( 'aria-label' ) ).toBe( 'Slider' );
	} );

	it( 'leaves an authored label alone', () => {
		const el = renderSlider( { extra: 'aria-label="My slider"' } );

		initSliders();

		expect( el.getAttribute( 'aria-label' ) ).toBe( 'My slider' );
	} );

	it( 'localises the arrow labels the saved markup hard-codes in English', () => {
		const el = renderSlider();

		initSliders();

		expect(
			el.querySelector( '.glidepress-slider__prev' ).getAttribute( 'aria-label' ),
		).toBe( 'Previous slide' );
		expect(
			el.querySelector( '.glidepress-slider__next' ).getAttribute( 'aria-label' ),
		).toBe( 'Next slide' );
	} );

	it( 'labels the controls with the strings PHP supplied', () => {
		window.glidepressSliderStrings = {
			previous: 'Diapositive précédente',
			goTo: 'Aller à la diapositive %s',
		};
		const el = renderSlider();

		try {
			initSliders();

			expect(
				el.querySelector( '.glidepress-slider__prev' ).getAttribute( 'aria-label' ),
			).toBe( 'Diapositive précédente' );
			// Swiper calls this later, as it renders, so it reads the strings then.
			expect(
				instances[ 0 ].params.pagination.renderBullet( 0, 'b' ),
			).toContain( 'aria-label="Aller à la diapositive 1"' );
		} finally {
			delete window.glidepressSliderStrings;
		}
	} );

	it( 'un-hides pre-2.0 pagination from assistive technology', () => {
		// Pre-2.0 markup hid the pagination while leaving its buttons
		// focusable, which is a WCAG 4.1.2 failure.
		const el = renderSlider();
		el.querySelector( '.glidepress-slider__pagination' ).setAttribute(
			'aria-hidden',
			'true',
		);

		initSliders();

		expect(
			el.querySelector( '.glidepress-slider__pagination' ).hasAttribute( 'aria-hidden' ),
		).toBe( false );
	} );

	it( 'names each pagination bullet', () => {
		// Swiper's own A11y module leaves a bullet unnamed as soon as
		// renderBullet is supplied, so the renderer has to name it: an empty
		// button with no accessible name is a WCAG 4.1.2 failure.
		renderSlider();

		initSliders();

		const bullet = document.createElement( 'div' );
		bullet.innerHTML = instances[ 0 ].params.pagination.renderBullet(
			2,
			'swiper-pagination-bullet',
		);

		expect( bullet.firstElementChild.getAttribute( 'aria-label' ) ).toBe(
			'Go to slide 3',
		);
		expect( bullet.firstElementChild.className ).toBe(
			'swiper-pagination-bullet',
		);
	} );
} );

describe( 'deferred initialisation', () => {
	/**
	 * Stub a global that remembers every observer it creates, so a test can
	 * fire one the way scrolling a slider into view would.
	 *
	 * @return {Array<Object>} One entry per observer constructed, in order.
	 */
	function stubIntersectionObserver() {
		const observers = [];

		window.IntersectionObserver = class {
			constructor( callback, options ) {
				this.callback = callback;
				this.options = options;
				this.disconnected = false;
				this.observed = [];
				observers.push( this );
			}
			observe( el ) {
				this.observed.push( el );
			}
			disconnect() {
				this.disconnected = true;
			}
		};

		return observers;
	}

	afterEach( () => {
		delete window.IntersectionObserver;
	} );

	it( 'does not build Swiper before the observer reports the slider near the viewport', () => {
		const observers = stubIntersectionObserver();
		renderSlider();

		initSliders();

		expect( instances ).toHaveLength( 0 );
		expect( observers ).toHaveLength( 1 );

		observers[ 0 ].callback( [ { isIntersecting: true } ] );

		expect( instances ).toHaveLength( 1 );
	} );

	it( 'ignores a callback that does not report intersection yet', () => {
		const observers = stubIntersectionObserver();
		renderSlider();

		initSliders();
		observers[ 0 ].callback( [ { isIntersecting: false } ] );

		expect( instances ).toHaveLength( 0 );
	} );

	it( 'watches with the documented rootMargin', () => {
		const observers = stubIntersectionObserver();
		renderSlider();

		initSliders();

		expect( observers[ 0 ].options ).toEqual( { rootMargin: '200px 0px' } );
	} );

	it( 'disconnects its observer once Swiper builds', () => {
		const observers = stubIntersectionObserver();
		renderSlider();

		initSliders();
		observers[ 0 ].callback( [ { isIntersecting: true } ] );

		expect( observers[ 0 ].disconnected ).toBe( true );
	} );

	it( 'does not start a second observer on a re-scan while still pending', () => {
		const observers = stubIntersectionObserver();
		renderSlider();

		initSliders();
		initSliders();

		expect( observers ).toHaveLength( 1 );
		expect( instances ).toHaveLength( 0 );
	} );

	it( 'disconnects a pending observer for a slider torn down before it ever fires', () => {
		const observers = stubIntersectionObserver();
		const el = renderSlider();

		initSliders();
		el.dispatchEvent(
			new window.CustomEvent( 'glidepress-slider:destroy', {
				bubbles: true,
			} ),
		);

		expect( observers[ 0 ].disconnected ).toBe( true );
		expect( instances ).toHaveLength( 0 );

		// And it is initialisable again afterwards, not stuck permanently pending.
		initSliders();
		expect( observers ).toHaveLength( 2 );
	} );

	it( 'falls back to building immediately without IntersectionObserver', () => {
		// jsdom itself has no IntersectionObserver, which every other test in
		// this file already relies on — asserted directly here so that premise
		// is not left implicit.
		expect( window.IntersectionObserver ).toBeUndefined();

		renderSlider();
		initSliders();

		expect( instances ).toHaveLength( 1 );
	} );
} );

describe( 'third-party features', () => {
	afterEach( () => {
		delete window.glidepressSliderFeatureUrls;
		delete window.glidepressSliderFeatures;
		document.head.innerHTML = '';
	} );

	it( 'sets each one up with its options, and survives one that throws', async () => {
		const setup = jest.fn();
		window.glidepressSliderFeatureUrls = {
			'acme/zoom': '/acme/zoom.js',
			'acme/bad': '/acme/bad.js',
		};
		const el = renderSlider( {
			config: JSON.stringify( {
				effect: 'slide',
				extensions: { 'acme/zoom': { scale: 2 }, 'acme/bad': {} },
			} ),
		} );
		const error = jest.spyOn( console, 'error' ).mockImplementation( () => {} );

		initSliders();
		window.glidepressSliderFeatures = {
			'acme/zoom': { setup },
			'acme/bad': {
				setup() {
					throw new Error( 'boom' );
				},
			},
		};
		document.head
			.querySelectorAll( 'script' )
			.forEach( ( script ) => script.dispatchEvent( new window.Event( 'load' ) ) );
		await new Promise( ( resolve ) => setTimeout( resolve ) );

		expect( instances ).toHaveLength( 1 );
		// Ours, not Swiper's.
		expect( instances[ 0 ].params ).not.toHaveProperty( 'extensions' );
		expect( setup ).toHaveBeenCalledWith(
			instances[ 0 ],
			expect.objectContaining( { sliderEl: el, options: { scale: 2 } } ),
		);
		expect( error ).toHaveBeenCalledWith(
			expect.stringContaining( 'acme/bad' ),
			expect.any( Error ),
		);
		expect( el.dataset.glidepressSliderReady ).toBe( 'true' );
		error.mockRestore();
	} );
} );

describe( 'change event', () => {
	let events;
	const record = ( event ) => events.push( event );

	beforeEach( () => {
		events = [];
		document.addEventListener( 'glidepress-slider:change', record );
	} );

	afterEach( () => {
		document.removeEventListener( 'glidepress-slider:change', record );
	} );

	// What Swiper does on landing somewhere: set the indexes, then emit.
	const land = ( swiper, realIndex, activeIndex = realIndex ) => {
		Object.assign( swiper, { realIndex, activeIndex } );
		swiper.emit( 'realIndexChange' );
	};

	it( 'bubbles from the block root with the slide moved to and from', () => {
		const el = renderSlider();
		initSliders();
		const [ swiper ] = instances;

		land( swiper, 1 );

		expect( events ).toHaveLength( 1 );
		expect( events[ 0 ].target ).toBe( el );
		expect( events[ 0 ].detail ).toEqual( { swiper, index: 1, previousIndex: 0 } );
	} );

	it( 'counts a loop’s or track’s copies as the slide they copy', () => {
		renderSlider();
		initSliders();
		const [ swiper ] = instances;

		// Position 7 of a repeated track is a copy of slide 2.
		land( swiper, 2, 7 );
		// A loop fix leaves Swiper's previousRealIndex mid-hop; ours stays the last slide reported.
		swiper.previousRealIndex = 5;
		land( swiper, 0, 3 );

		expect( events.map( ( { detail } ) => [ detail.previousIndex, detail.index ] ) ).toEqual( [
			[ 0, 2 ],
			[ 2, 0 ],
		] );
	} );

	it( 'fires only on a different slide, not on every slide change', () => {
		renderSlider();
		initSliders();

		instances[ 0 ].emit( 'slideChange' );

		expect( events ).toHaveLength( 0 );
	} );
} );

describe( 'ready event', () => {
	let events;
	const record = ( event ) => events.push( event );

	beforeEach( () => {
		events = [];
		document.addEventListener( 'glidepress-slider:ready', record );
	} );

	afterEach( () => {
		document.removeEventListener( 'glidepress-slider:ready', record );
	} );

	it( 'bubbles from the block root with the live instance', () => {
		const el = renderSlider();

		initSliders();

		expect( events ).toHaveLength( 1 );
		expect( events[ 0 ].target ).toBe( el );
		expect( events[ 0 ].detail.swiper ).toBe( instances[ 0 ] );
		expect( events[ 0 ].detail.rebuilt ).toBe( false );
	} );

	it( 'fires once the slider is marked ready, not before', () => {
		let flag;
		const el = renderSlider();
		el.addEventListener( 'glidepress-slider:ready', () => {
			flag = el.dataset.glidepressSliderReady;
		} );

		initSliders();

		expect( flag ).toBe( 'true' );
	} );

	it( 'waits for a deferred build', () => {
		const observers = [];
		window.IntersectionObserver = class {
			constructor( callback ) {
				this.callback = callback;
				observers.push( this );
			}
			observe() {}
			disconnect() {}
		};
		renderSlider();

		try {
			initSliders();
			expect( events ).toHaveLength( 0 );

			observers[ 0 ].callback( [ { isIntersecting: true } ] );
			expect( events ).toHaveLength( 1 );
		} finally {
			delete window.IntersectionObserver;
		}
	} );

	it( 'fires again with the replacement after a responsive rebuild', () => {
		renderSlider( {
			slides: `
				<div class="swiper-slide">keep</div>
				<div class="swiper-slide glidepress-slide--hide-mobile">drop</div>`,
		} );

		initSliders();

		// The tablet breakpoint's change listener is the rebuild.
		const { calls, results } = window.matchMedia.mock;
		const tablet = results.find(
			( { value }, index ) =>
				calls[ index ][ 0 ] === '(min-width: 768px)' &&
				value.addEventListener.mock.calls.length,
		).value;
		const [ , rebuild ] = tablet.addEventListener.mock.calls[ 0 ];

		rebuild();

		expect( events ).toHaveLength( 2 );
		expect( events[ 1 ].detail.rebuilt ).toBe( true );
		expect( events[ 1 ].detail.swiper ).toBe( instances[ 1 ] );
	} );

	it( 'tells a nested slider apart by its target', () => {
		renderSlider( {
			slides: `<div class="swiper-slide">
				<div class="glidepress-slider glidepress-slider--slide"
					data-swiper-config='${ CONFIG }'>
					<div class="swiper"><div class="swiper-wrapper">
						<div class="swiper-slide">inner</div>
					</div></div>
				</div>
			</div>`,
		} );

		initSliders();

		const roots = [ ...document.querySelectorAll( '.glidepress-slider' ) ];
		expect( events.map( ( event ) => event.target ) ).toEqual( roots );
	} );
} );

describe( 'autoplay control', () => {
	it( 'injects a pause button when autoplay asks for one', () => {
		// Rendered at runtime rather than saved, so sliders published before
		// 2.3.0 gain it without a re-save.
		const el = renderSlider( {
			config: JSON.stringify( {
				autoplay: { delay: 3000, showPauseButton: true },
			} ),
		} );

		initSliders();

		expect(
			el.querySelector( '.glidepress-slider__autoplay-toggle' ),
		).not.toBeNull();
	} );

	it( 'omits it when the option is off', () => {
		const el = renderSlider( {
			config: JSON.stringify( {
				autoplay: { delay: 3000, showPauseButton: false },
			} ),
		} );

		initSliders();

		expect(
			el.querySelector( '.glidepress-slider__autoplay-toggle' ),
		).toBeNull();
	} );

	it( 'adds no button to a slider without autoplay', () => {
		const el = renderSlider();

		initSliders();

		expect(
			el.querySelector( '.glidepress-slider__autoplay-toggle' ),
		).toBeNull();
	} );
} );

describe( 'reduced motion', () => {
	it( 'collapses the manual transition to a near-instant jump', () => {
		// 1ms rather than 0 so Swiper still runs its transition lifecycle.
		stubMatchMedia( { 'prefers-reduced-motion': true } );
		renderSlider();

		initSliders();

		expect( instances[ 0 ].params.speed ).toBe( 1 );
	} );

	it( 'keeps the configured speed otherwise', () => {
		renderSlider();

		initSliders();

		expect( instances[ 0 ].params.speed ).toBe( 300 );
	} );
} );

describe( 'responsive visibility', () => {
	const SLIDES = `
		<div class="swiper-slide" style="color:red">keep</div>
		<div class="swiper-slide glidepress-slide--hide-mobile">drop on mobile</div>`;

	it( 'removes a hidden slide from the DOM before Swiper counts it', () => {
		// display:none is not enough — Swiper still counts a hidden slide, so it
		// would take a pagination bullet and a per-view slot.
		const el = renderSlider( { slides: SLIDES } );

		initSliders();

		const remaining = el.querySelectorAll( '.swiper-slide' );
		expect( remaining ).toHaveLength( 1 );
		expect( remaining[ 0 ].textContent ).toBe( 'keep' );
	} );

	it( 'keeps every slide when the viewport is wide enough', () => {
		stubMatchMedia( { 'min-width: 768px': true, 'min-width: 1024px': true } );
		const el = renderSlider( { slides: SLIDES } );

		initSliders();

		expect( el.querySelectorAll( '.swiper-slide' ) ).toHaveLength( 2 );
	} );

	it( 'preserves the inline styles block supports serialized', () => {
		// destroy()'s style cleanup strips the whole attribute, which would also
		// erase the author's padding, min-height and background colour.
		const el = renderSlider( { slides: SLIDES } );

		initSliders();

		expect(
			el.querySelector( '.swiper-slide' ).getAttribute( 'style' ),
		).toBe( 'color:red' );
	} );

	it( 'watches both breakpoints so a crossing can rebuild', () => {
		renderSlider( { slides: SLIDES } );

		initSliders();

		const queries = window.matchMedia.mock.calls.map( ( [ q ] ) => q );
		expect( queries ).toContain( '(min-width: 768px)' );
		expect( queries ).toContain( '(min-width: 1024px)' );
	} );
} );

describe( 'teardown', () => {
	const SLIDES = `
		<div class="swiper-slide" style="color:red">keep</div>
		<div class="swiper-slide glidepress-slide--hide-mobile">drop on mobile</div>`;

	/**
	 * Add a second slider, the way a theme injecting content would.
	 *
	 * @return {HTMLElement} Its block root.
	 */
	function appendSlider() {
		document.body.insertAdjacentHTML(
			'beforeend',
			`<div class="glidepress-slider" data-swiper-config='${ CONFIG }'>
				<div class="swiper"><div class="swiper-wrapper">
					<div class="swiper-slide">B</div>
				</div></div>
			</div>`,
		);

		return document.body.lastElementChild;
	}

	/**
	 * @param {Node} target Slider, container or document.
	 */
	function dispatchDestroy( target ) {
		target.dispatchEvent(
			new window.CustomEvent( 'glidepress-slider:destroy', {
				bubbles: true,
			} ),
		);
	}

	/**
	 * @return {{added: number, removed: number}} Listeners across every media
	 * query list the runtime asked for.
	 */
	function mediaListeners() {
		return window.matchMedia.mock.results.reduce(
			( total, { value } ) => ( {
				added: total.added + value.addEventListener.mock.calls.length,
				removed:
					total.removed +
					value.removeEventListener.mock.calls.length,
			} ),
			{ added: 0, removed: 0 },
		);
	}

	afterEach( () => {
		delete window.ResizeObserver;
	} );

	it( 'releases a slider that has left the page on the next scan', () => {
		renderSlider();
		initSliders();

		// A theme swapping the region out — AJAX pagination, a route change.
		document.body.innerHTML = '';
		initSliders();

		expect( instances[ 0 ].destroyed ).toBe( true );
	} );

	it( 'takes the media query listeners off with it', () => {
		// These are the ones nothing else releases: the query list lives in the
		// browser, so it holds the detached block through the handler.
		renderSlider( { slides: SLIDES } );
		initSliders();

		expect( mediaListeners().added ).toBeGreaterThan( 0 );

		document.body.innerHTML = '';
		initSliders();

		const { added, removed } = mediaListeners();
		expect( removed ).toBe( added );
	} );

	it( 'stops watching the page for a peek slider it took down', () => {
		const observers = [];
		window.ResizeObserver = class {
			constructor() {
				this.disconnected = false;
				observers.push( this );
			}
			observe() {}
			disconnect() {
				this.disconnected = true;
			}
		};

		const el = renderSlider();
		el.classList.add( 'glidepress-slider--overflow' );

		initSliders();

		expect( observers.length ).toBeGreaterThan( 0 );
		expect( el.style.getPropertyValue( '--gp-peek-start' ) ).not.toBe( '' );

		dispatchDestroy( el );

		expect( observers.every( ( { disconnected } ) => disconnected ) ).toBe(
			true,
		);
		// The breakout is nothing but these two properties, and no one is
		// keeping them in step with the page any more.
		expect( el.style.getPropertyValue( '--gp-peek-start' ) ).toBe( '' );
		expect( el.style.getPropertyValue( '--gp-peek-end' ) ).toBe( '' );
	} );

	it( 'leaves a slider that is still on the page alone', () => {
		renderSlider();
		initSliders();

		initSliders();

		expect( instances[ 0 ].destroyed ).toBe( false );
	} );

	it( 'takes down only the slider the event was fired on', () => {
		const first = renderSlider();
		const second = appendSlider();
		initSliders();

		dispatchDestroy( second );

		expect( instances[ 0 ].destroyed ).toBe( false );
		expect( instances[ 1 ].destroyed ).toBe( true );
		expect( first.dataset.glidepressSliderReady ).toBe( 'true' );
	} );

	it( 'takes down every slider when the event reaches the document', () => {
		renderSlider();
		appendSlider();
		initSliders();

		dispatchDestroy( document );

		expect( instances ).toHaveLength( 2 );
		expect( instances.every( ( { destroyed } ) => destroyed ) ).toBe( true );
	} );

	it( 'gives back the slides responsive visibility took out', () => {
		// A slider taken down in place has to be left as the page was served,
		// or the slides this device hides are simply gone.
		const el = renderSlider( { slides: SLIDES } );
		initSliders();

		expect( el.querySelectorAll( '.swiper-slide' ) ).toHaveLength( 1 );

		dispatchDestroy( el );

		const slides = [ ...el.querySelectorAll( '.swiper-slide' ) ];
		expect( slides.map( ( slide ) => slide.textContent.trim() ) ).toEqual( [
			'keep',
			'drop on mobile',
		] );
		// Restored from the snapshot taken before Swiper's cleanup stripped it.
		expect( slides[ 0 ].getAttribute( 'style' ) ).toBe( 'color:red' );
	} );

	it( 'can be initialised again afterwards', () => {
		// What a theme moving a slider across the document does: take it down,
		// re-attach it, re-scan.
		const el = renderSlider( {
			config: JSON.stringify( {
				autoplay: { delay: 3000, showPauseButton: true },
			} ),
		} );
		initSliders();

		dispatchDestroy( el );

		expect( el.dataset.glidepressSliderReady ).toBeUndefined();

		initSliders();

		expect( instances ).toHaveLength( 2 );
		// The pause button is injected at init, so a second one would stack.
		expect(
			el.querySelectorAll( '.glidepress-slider__autoplay-toggle' ),
		).toHaveLength( 1 );
	} );
} );

describe( '1.x markup', () => {
	/**
	 * @return {HTMLElement} A block root as 1.x saved it.
	 */
	function renderLegacy() {
		document.body.innerHTML = `
			<div class="jw-slider swiper-container jw-slider--effect-fade jw-slider--overflow jw-slider--equal-height"
				data-config='{"transitionEffect":"fade"}'
				style="--arrow-background: red; --arrow-background-radius: 4px; --pagination-inactive-color: blue">
				<div class="swiper-wrapper"><div class="swiper-slide">A</div></div>
				<button class="swiper-button-prev"></button>
				<button class="swiper-button-next"></button>
				<div class="swiper-pagination" role="tablist"></div>
			</div>`;

		return document.querySelector( '.jw-slider' );
	}

	it( 'is initialised from its own data-config attribute', () => {
		renderLegacy();

		initSliders();

		expect( instances ).toHaveLength( 1 );
	} );

	it( 'gains the 2.0 class names', () => {
		const el = renderLegacy();

		initSliders();

		expect( el.classList.contains( 'glidepress-slider' ) ).toBe( true );
		expect( el.classList.contains( 'glidepress-slider--fade' ) ).toBe( true );
		expect( el.classList.contains( 'glidepress-slider--overflow' ) ).toBe(
			true,
		);
		expect(
			el.classList.contains( 'glidepress-slider--equal-height' ),
		).toBe( true );
	} );

	it( 'nests the wrapper in a .swiper viewport', () => {
		// 1.x put .swiper-wrapper on the block root; the overflow mode needs the
		// extra element to clip against.
		const el = renderLegacy();

		initSliders();

		expect(
			el.querySelector( ':scope > .swiper > .swiper-wrapper' ),
		).not.toBeNull();
	} );

	it( 'renames the arrows and gives them an icon', () => {
		// 1.x relied on Swiper's icon font, which 2.0 no longer ships.
		const el = renderLegacy();

		initSliders();

		const prev = el.querySelector( '.glidepress-slider__prev' );
		expect( prev ).not.toBeNull();
		expect( prev.type ).toBe( 'button' );
		expect( prev.querySelector( 'svg' ) ).not.toBeNull();
	} );

	it( 'drops the bogus tablist role from the pagination', () => {
		const el = renderLegacy();

		initSliders();

		const pagination = el.querySelector( '.glidepress-slider__pagination' );
		expect( pagination ).not.toBeNull();
		expect( pagination.hasAttribute( 'role' ) ).toBe( false );
	} );

	it( 'maps the 1.x custom properties onto their 2.0 names', () => {
		const el = renderLegacy();

		initSliders();

		expect( el.style.getPropertyValue( '--arrow-bg' ).trim() ).toBe( 'red' );
		expect( el.style.getPropertyValue( '--arrow-radius' ).trim() ).toBe(
			'4px',
		);
		expect(
			el.style.getPropertyValue( '--pagination-color-inactive' ).trim(),
		).toBe( 'blue' );
	} );
} );
