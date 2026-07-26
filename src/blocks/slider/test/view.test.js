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

			on( name, handler ) {
				this.handlers[ name ] = handler;
			}

			destroy() {
				this.destroyed = true;
				this.handlers.destroy?.();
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
