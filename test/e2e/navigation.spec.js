/**
 * Initialisation and the three ways a visitor moves between slides.
 */

const { test, expect } = require( '@playwright/test' );

const {
	READY,
	activeIndex,
	activeSlideText,
	gotoKitchenSink,
	realIndex,
	slider,
	slides,
} = require( './support/helpers' );

test.beforeEach( async ( { page } ) => {
	await gotoKitchenSink( page );
} );

test.describe( 'initialisation', () => {
	test( 'every slider on the page initialises exactly once', async ( {
		page,
	} ) => {
		const roots = page.locator( '.glidepress-slider' );
		const ready = page.locator( `.glidepress-slider[${ READY }]` );

		const total = await roots.count();
		expect( total ).toBeGreaterThan( 20 );
		await expect( ready ).toHaveCount( total );

		// Swiper marks its own container on init. One per block root — a second
		// pass over an already-initialised slider would nest another.
		const containers = page.locator( '.swiper-initialized' );
		await expect( containers ).toHaveCount( total );
	} );

	test( 'a re-scan does not initialise anything twice', async ( { page } ) => {
		// Themes that inject content after load are told to fire this event.
		const before = await page.locator( '.swiper-initialized' ).count();

		await page.evaluate( () => {
			document.dispatchEvent(
				new CustomEvent( 'glidepress-slider:refresh' ),
			);
		} );
		await page.waitForTimeout( 300 );

		await expect( page.locator( '.swiper-initialized' ) ).toHaveCount(
			before,
		);
	} );

	test( 'no console errors while the page comes up', async ( { page } ) => {
		const errors = [];
		page.on( 'pageerror', ( error ) => errors.push( error.message ) );
		page.on( 'console', ( message ) => {
			if ( message.type() === 'error' ) {
				errors.push( message.text() );
			}
		} );

		await gotoKitchenSink( page );

		expect( errors ).toEqual( [] );
	} );
} );

test.describe( 'arrows', () => {
	test( 'advance and rewind the slider', async ( { page } ) => {
		const el = slider( page, 'Defaults' );

		expect( await activeIndex( el ) ).toBe( 0 );

		await el.locator( '.glidepress-slider__next' ).click();
		await expect.poll( () => activeIndex( el ) ).toBe( 1 );

		await el.locator( '.glidepress-slider__prev' ).click();
		await expect.poll( () => activeIndex( el ) ).toBe( 0 );
	} );

	test( 'stay clickable on a slider shorter than the pagination row', async ( {
		page,
	} ) => {
		// The overlaid pagination row spans the slider's full width; on a short
		// slider it reaches up over the vertically centred arrows, and its
		// empty stretches used to swallow their clicks.
		const el = slider( page, 'Defaults' );
		await el.evaluate( ( node ) => {
			for ( const slide of node.querySelectorAll( '.swiper-slide' ) ) {
				slide.style.height = '40px';
				slide.style.minHeight = '0';
				slide.style.padding = '0';
				slide.style.overflow = 'hidden';
			}
			node.querySelector( ':scope > .swiper' ).swiper.update();
		} );

		// Guards the premise: the row really does overlap the arrow.
		const overlaps = await el.evaluate( ( node ) => {
			const arrow = node
				.querySelector( ':scope > .glidepress-slider__next' )
				.getBoundingClientRect();
			const row = node
				.querySelector( ':scope > .glidepress-slider__pagination' )
				.getBoundingClientRect();

			return arrow.bottom > row.top && arrow.top < row.bottom;
		} );
		expect( overlaps ).toBe( true );

		await el.locator( '.glidepress-slider__next' ).click( { timeout: 5000 } );
		await expect.poll( () => activeIndex( el ) ).toBe( 1 );

		// And the bullets still take their own clicks.
		await el
			.locator( '.glidepress-slider__pagination .swiper-pagination-bullet' )
			.nth( 2 )
			.click( { timeout: 5000 } );
		await expect.poll( () => activeIndex( el ) ).toBe( 2 );
	} );

	test( 'step one slide at a time on the tightest looping peek', async ( {
		page,
	} ) => {
		// Three slides is the fewest a peeking loop can carry, and the peek
		// buffer has to give way at that count: with it, Swiper's wrap shift
		// runs off the end of the run and "next" from the first slide landed on
		// the third. Read by slide text rather than position, because loop mode
		// reorders the live elements under both.
		const el = slider( page, 'Peek loop tight' );
		await el.scrollIntoViewIfNeeded();

		expect( await activeSlideText( el ) ).toBe( 'Slide 1' );

		/**
		 * Click an arrow and wait for the slide it lands on.
		 *
		 * The active class lands before the transition ends, and Swiper drops a
		 * move requested while a looping slider is still animating — so each
		 * step also waits out the transition before the next click.
		 *
		 * @param {string} direction 'next' or 'prev'.
		 * @param {string} expected  Heading of the slide it should land on.
		 */
		const step = async ( direction, expected ) => {
			await el.locator( `.glidepress-slider__${ direction }` ).click();
			await expect.poll( () => activeSlideText( el ) ).toBe( expected );
			await page.waitForTimeout( 400 );
		};

		for ( const expected of [ 'Slide 2', 'Slide 3', 'Slide 1' ] ) {
			await step( 'next', expected );
		}

		// And the same the other way round.
		for ( const expected of [ 'Slide 3', 'Slide 2', 'Slide 1' ] ) {
			await step( 'prev', expected );
		}
	} );

	test( 'are not rendered when switched off', async ( { page } ) => {
		const el = slider( page, 'No arrows' );

		await expect( el.locator( '.glidepress-slider__next' ) ).toHaveCount(
			0,
		);
		await expect( el.locator( '.glidepress-slider__prev' ) ).toHaveCount(
			0,
		);
	} );
} );

test.describe( 'pagination', () => {
	test( 'renders one bullet per slide and jumps to the chosen one', async ( {
		page,
	} ) => {
		const el = slider( page, 'Defaults' );
		const bullets = el.locator(
			'.glidepress-slider__pagination .swiper-pagination-bullet',
		);

		await expect( bullets ).toHaveCount( await slides( el ).count() );

		await bullets.nth( 2 ).click();
		await expect.poll( () => activeIndex( el ) ).toBe( 2 );
	} );

	test( 'gives every bullet an accessible name', async ( { page } ) => {
		// A bullet is an empty button: unnamed, it reaches a screen reader as
		// nothing at all. Swiper's A11y module bows out of naming bullets once
		// renderBullet is supplied, so this is the runtime's own doing.
		const el = slider( page, 'Defaults' );
		const bullets = el.locator(
			'.glidepress-slider__pagination .swiper-pagination-bullet',
		);

		const total = await bullets.count();
		for ( let index = 0; index < total; index++ ) {
			await expect( bullets.nth( index ) ).toHaveAccessibleName(
				`Go to slide ${ index + 1 }`,
			);
		}
	} );

	test( 'renders a fraction counter', async ( { page } ) => {
		const el = slider( page, 'Fraction pagination' );
		const fraction = el.locator( '.glidepress-slider__pagination' );

		await expect( fraction ).toContainText( '1' );
		await expect( fraction ).toContainText( '4' );

		await el.locator( '.glidepress-slider__next' ).click();
		await expect
			.poll( async () => {
				const text = await fraction.textContent();

				return text.replace( /\s/g, '' );
			} )
			.toContain( '2' );
	} );

	test( 'renders a progress bar that fills as it advances', async ( {
		page,
	} ) => {
		const el = slider( page, 'Progress pagination' );
		const fill = el.locator( '.swiper-pagination-progressbar-fill' );

		await expect( fill ).toHaveCount( 1 );

		/**
		 * @return {Promise<number>} The fill's horizontal scale factor.
		 */
		const scale = () =>
			fill.evaluate( ( node ) => {
				const matrix = new DOMMatrixReadOnly(
					getComputedStyle( node ).transform,
				);

				return matrix.a;
			} );

		const start = await scale();
		await el.locator( '.glidepress-slider__next' ).click();
		await page.waitForTimeout( 500 );

		expect( await scale() ).toBeGreaterThan( start );
	} );

	test( 'is not rendered when switched off', async ( { page } ) => {
		await expect(
			slider( page, 'No pagination' ).locator(
				'.glidepress-slider__pagination',
			),
		).toHaveCount( 0 );
	} );
} );

test.describe( 'keyboard', () => {
	test( 'arrow keys move the focused slider', async ( { page } ) => {
		const el = slider( page, 'Defaults' );

		// Swiper's keyboard module listens on the document and acts on whichever
		// slider is in the viewport, so scroll this one into view and focus its
		// own control rather than relying on page position alone.
		await el.scrollIntoViewIfNeeded();
		await el.locator( '.glidepress-slider__next' ).focus();

		await page.keyboard.press( 'ArrowRight' );
		await expect.poll( () => activeIndex( el ) ).toBe( 1 );

		await page.keyboard.press( 'ArrowLeft' );
		await expect.poll( () => activeIndex( el ) ).toBe( 0 );
	} );

	test( 'does nothing when keyboard navigation is off', async ( { page } ) => {
		const el = slider( page, 'No interaction' );

		await el.scrollIntoViewIfNeeded();
		await page.waitForTimeout( 200 );

		const before = await activeSlideText( el );
		await page.keyboard.press( 'ArrowRight' );
		await page.waitForTimeout( 400 );

		expect( await activeSlideText( el ) ).toBe( before );
	} );

	test( 'arrow keys work on a slider below the fold', async ( { page } ) => {
		// Swiper decides whether to answer a keypress by comparing the
		// slider's offset against the window (its `onlyInViewport` option), so
		// a mistake in that comparison only shows once the page is scrolled
		// past one screenful. The test above uses the first slider on the page,
		// which sits inside the opening viewport and cannot catch it.
		const el = slider( page, 'Equal height' );
		await el.scrollIntoViewIfNeeded();

		// Assert the premise rather than assume it. If the page ever shortens
		// and this slider drifts above the fold, this fails loudly instead of
		// passing while covering nothing.
		const scrolled = await page.evaluate( () => window.scrollY );
		expect( scrolled ).toBeGreaterThan( page.viewportSize().height );

		await el.locator( '.glidepress-slider__next' ).focus();

		await page.keyboard.press( 'ArrowRight' );
		await expect.poll( () => activeIndex( el ) ).toBe( 1 );

		await page.keyboard.press( 'ArrowLeft' );
		await expect.poll( () => activeIndex( el ) ).toBe( 0 );
	} );

	test( 'every keyboard-navigable slider answers an arrow key', async ( {
		page,
	} ) => {
		// A full sweep of every top-level slider, each with its own settle-time
		// waits — the slowest test in the suite by design, and CPU contention
		// from CI's parallel workers can push it past the default timeout.
		test.slow();

		// The sweep exists because a positional bug reads as a handful of
		// unrelated failures otherwise: when Swiper 14 broke the viewport
		// comparison, only the three nested specs failed, which badly
		// understated a regression affecting every slider past the first
		// screenful.
		//
		// Eligibility is derived from each slider's own Swiper params rather
		// than a hardcoded list, so adding a fixture extends this test for free
		// and a fixture that turns keyboard off is skipped automatically.
		const labels = await page.evaluate( () =>
			[ ...document.querySelectorAll( '.glidepress-slider' ) ]
				// Nested sliders hand their keys back and forth with the
				// slider containing them; nested.spec.js covers that pairing.
				.filter(
					( node ) =>
						! node.parentElement.closest( '.glidepress-slider' ),
				)
				.map( ( node ) => node.getAttribute( 'aria-label' ) ),
		);

		const stuck = [];

		for ( const label of labels ) {
			const el = slider( page, label );
			const next = el.locator( ':scope > .glidepress-slider__next' );

			const eligible = await el.evaluate( ( node ) => {
				const swiper = node.querySelector( ':scope > .swiper' )?.swiper;

				return Boolean(
					swiper?.params?.keyboard?.enabled &&
						// Autoplay would advance the slider on its own and make
						// a dead keypress look like a working one.
						! swiper.params.autoplay &&
						swiper.slides.length > 1,
				);
			} );

			if ( ! eligible || ( await next.count() ) === 0 ) {
				continue;
			}

			// Positioned with deliberate clearance below the viewport top.
			// Swiper's viewport test asks whether any *corner* of the slider
			// sits within the window, and it is fussier than it looks: a
			// slider taller than the viewport has its bottom corners off-screen,
			// so everything rests on the top pair — which `scrollIntoView`
			// leaves at y≈0, close enough to fail the `>= 0` comparison on a
			// fractional layout. Scrolling to a fixed offset keeps the top
			// corners unambiguously inside the window. This is Swiper's own
			// behaviour, not something the plugin controls; without it the
			// sweep reports perfectly healthy sliders.
			await el.evaluate( ( node ) => {
				const top =
					node.getBoundingClientRect().top + window.scrollY - 100;
				window.scrollTo( 0, Math.max( 0, top ) );
			} );
			await page.waitForTimeout( 100 );

			// Rewound immediately before its own keypress. A key event is
			// dispatched on the document, so *every* in-view slider with the
			// keyboard enabled answers it — by the time the sweep reaches a
			// three-slide slider, earlier presses have already walked it to its
			// last slide, where it cannot advance and looks broken. Rewinding
			// makes each slider's result depend only on its own press.
			await el.evaluate( ( node ) =>
				node.querySelector( ':scope > .swiper' ).swiper.slideTo( 0, 0 ),
			);
			await page.waitForTimeout( 100 );

			// Which slide is showing, not where it sits: a peeking loop re-seats
			// the active slide into the same DOM slot after every move, so a
			// position would report a slider that moved perfectly well as deaf.
			const before = await realIndex( el );
			// Swiper reads the keys of its own axis: down for a vertical slider.
			const vertical = await el.evaluate(
				( node ) =>
					node.querySelector( ':scope > .swiper' ).swiper.params.direction === 'vertical',
			);
			await next.focus();
			await page.keyboard.press( vertical ? 'ArrowDown' : 'ArrowRight' );
			await page.waitForTimeout( 400 );
			const after = await realIndex( el );

			if ( after === before ) {
				stuck.push( label );
			}
		}

		// Named rather than counted, so a failure says which sliders went deaf.
		expect( stuck ).toEqual( [] );
	} );
} );

test.describe( 'grouped stepping', () => {
	test( 'advances a full screenful per step', async ( { page } ) => {
		// At the default 1280px viewport this slider shows 4 per view and steps
		// 4 at a time, so one arrow click must land on slide 5.
		const el = slider( page, 'Grouped stepping' );

		expect( await activeSlideText( el ) ).toBe( 'Slide 1' );

		await el.locator( '.glidepress-slider__next' ).click();
		await expect.poll( () => activeSlideText( el ) ).toBe( 'Slide 5' );
	} );

	test( 'steps one at a time when no group is set', async ( { page } ) => {
		const el = slider( page, 'Responsive per view' );

		expect( await activeSlideText( el ) ).toBe( 'Slide 1' );

		await el.locator( '.glidepress-slider__next' ).click();
		await expect.poll( () => activeSlideText( el ) ).toBe( 'Slide 2' );
	} );
} );

test.describe( 'drag and swipe', () => {
	test( 'is disabled when the option is off', async ( { page } ) => {
		const el = slider( page, 'No interaction' );

		const allowed = await el
			.locator( '.swiper' )
			.evaluate( ( node ) => node.swiper?.params?.allowTouchMove );

		expect( allowed ).toBe( false );
	} );

	test( 'is enabled by default', async ( { page } ) => {
		const allowed = await slider( page, 'Defaults' )
			.locator( '.swiper' )
			.evaluate( ( node ) => node.swiper?.params?.allowTouchMove );

		expect( allowed ).toBe( true );
	} );
} );
