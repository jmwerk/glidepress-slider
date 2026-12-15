/**
 * Layout regressions.
 *
 * Every assertion here corresponds to something that actually shipped broken:
 * the peek mode escaping its container and scrolling the document sideways
 * (2.5.1), a full-width slider stopping one gutter short of a screen edge
 * (2.6.0), and the pagination and pause button misaligning under gutter arrows
 * (2.6.1). None of them are reachable without a real browser laying the page out.
 */

const { test, expect } = require( '@playwright/test' );

const {
	expectNoHorizontalOverflow,
	gotoKitchenSink,
	slider,
	slides,
} = require( './support/helpers' );

/** Mobile, tablet and desktop, either side of the 768/1024 breakpoints. */
const VIEWPORTS = [
	{ name: 'mobile', width: 375, height: 800 },
	{ name: 'tablet', width: 800, height: 900 },
	{ name: 'desktop', width: 1280, height: 900 },
];

/**
 * @param {import('@playwright/test').Locator} locator
 * @return {Promise<DOMRect>} The element's bounding box.
 */
async function box( locator ) {
	const found = await locator.boundingBox();
	expect( found ).not.toBeNull();

	return found;
}

/**
 * Whether a slide is rendered in each of the peek gutters.
 *
 * The gutters are the viewport's own padding bands, so this asks whether any
 * slide overlaps each band — not which slide, which loop mode keeps changing.
 *
 * `moving` comes back with it so a caller polling this cannot pass on a frame
 * caught mid-transition, where a slide on its way through a band occupies it
 * whether or not it comes to rest there.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<{leading: boolean, trailing: boolean, moving: boolean}>} One
 *   flag per side, plus whether the slider was still moving.
 */
function occupiedGutters( sliderEl ) {
	return sliderEl.evaluate( ( node ) => {
		const viewport = node.querySelector( ':scope > .swiper' );
		const rect = viewport.getBoundingClientRect();
		const style = getComputedStyle( viewport );
		const padLeft = parseFloat( style.paddingLeft );
		const padRight = parseFloat( style.paddingRight );

		const all = [
			...node.querySelectorAll(
				':scope > .swiper > .swiper-wrapper > .swiper-slide',
			),
		].map( ( slide ) => slide.getBoundingClientRect() );

		return {
			// Something rendered in the leading padding band…
			leading: all.some(
				( r ) => r.left < rect.left + padLeft && r.right > rect.left,
			),
			// …and in the trailing one.
			trailing: all.some(
				( r ) => r.right > rect.right - padRight && r.left < rect.right,
			),
			moving: Boolean( viewport.swiper?.animating ),
		};
	} );
}

/**
 * Count the frames where the gutter a move is heading into holds no slide.
 *
 * Sampling has to start before the click, because what is being watched is the
 * move itself: a slide that only arrives once the slider has come to rest reads
 * as filled to any check made afterwards.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @param {string}                             direction 'next' or 'prev'.
 * @return {Promise<number>} Frames with that gutter empty, over ~700ms.
 */
function blankFramesAhead( sliderEl, direction ) {
	return sliderEl.evaluate(
		( node, heading ) =>
			new Promise( ( resolve ) => {
				const viewport = node.querySelector( ':scope > .swiper' );
				const started = performance.now();
				let blank = 0;

				const tick = () => {
					const rect = viewport.getBoundingClientRect();
					const style = getComputedStyle( viewport );
					const padLeft = parseFloat( style.paddingLeft );
					const padRight = parseFloat( style.paddingRight );
					const all = [
						...node.querySelectorAll(
							':scope > .swiper > .swiper-wrapper > .swiper-slide',
						),
					].map( ( slide ) => slide.getBoundingClientRect() );

					const filled =
						heading === 'next'
							? all.some(
								( r ) =>
									r.right > rect.right - padRight &&
										r.left < rect.right,
							)
							: all.some(
								( r ) =>
									r.left < rect.left + padLeft &&
										r.right > rect.left,
							);

					if ( ! filled ) {
						blank += 1;
					}

					if ( performance.now() - started > 700 ) {
						resolve( blank );
						return;
					}

					requestAnimationFrame( tick );
				};

				requestAnimationFrame( tick );
			} ),
		direction,
	);
}

test.describe( 'overflow / peek', () => {
	for ( const viewport of VIEWPORTS ) {
		test( `does not scroll the document sideways at ${ viewport.name }`, async ( {
			page,
		} ) => {
			// The 2.5.1 regression in one assertion. Revealing the neighbours by
			// dropping the clip meant every following slide rendered across the
			// page and the document grew wider than the window.
			await page.setViewportSize( viewport );
			await gotoKitchenSink( page );

			await expectNoHorizontalOverflow( page );
		} );
	}

	test( 'peeked slides are removed from the tab order', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Peek' );
		await el.scrollIntoViewIfNeeded();

		// `inert` rather than `aria-hidden`: these slides hold real links and
		// buttons, and hiding a focusable element from assistive tech while
		// leaving it tabbable is a WCAG 4.1.2 failure.
		const inert = await el.evaluate( ( node ) => {
			const all = [
				...node.querySelectorAll(
					':scope > .swiper > .swiper-wrapper > .swiper-slide',
				),
			];

			return {
				total: all.length,
				inert: all.filter( ( slide ) => slide.hasAttribute( 'inert' ) )
					.length,
				activeIsInert: all
					.find( ( slide ) =>
						slide.classList.contains( 'swiper-slide-active' ),
					)
					?.hasAttribute( 'inert' ),
			};
		} );

		expect( inert.inert ).toBeGreaterThan( 0 );
		expect( inert.inert ).toBeLessThan( inert.total );
		expect( inert.activeIsInert ).toBe( false );
	} );

	test( 'the peek room is the viewport’s own padding, and it clips', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Peek' );
		await el.scrollIntoViewIfNeeded();

		const peek = await el.evaluate( ( node ) => {
			const viewport = node.querySelector( ':scope > .swiper' );
			const style = getComputedStyle( viewport );
			const padStart = parseFloat( style.paddingInlineStart );
			const padEnd = parseFloat( style.paddingInlineEnd );

			return {
				overflowX: style.overflowX,
				boxSizing: style.boxSizing,
				padStart,
				padEnd,
				contentWidth:
					viewport.getBoundingClientRect().width - padStart - padEnd,
				rootWidth: node.getBoundingClientRect().width,
			};
		} );

		// Swiper's track legitimately runs past the container — what matters is
		// that the container clips it. Revealing the neighbours with
		// `overflow: visible` instead is what let every following slide render
		// across the page in 2.5.0.
		expect( peek.overflowX ).toBe( 'hidden' );

		// The padding has to come out of the declared width. A content-box theme
		// would otherwise push the viewport wider than the width the breakout
		// sets and hang it past the screen edge.
		expect( peek.boxSizing ).toBe( 'border-box' );

		// The viewport is deliberately wider than the block (see the screen-edge
		// test below), but only by its gutters: what is left over for the slides
		// still sits on the content column.
		expect( peek.contentWidth ).toBeLessThanOrEqual( peek.rootWidth + 1 );

		// And there must actually be room to peek into.
		expect( peek.padStart ).toBeGreaterThan( 0 );
		expect( peek.padEnd ).toBeGreaterThan( 0 );
	} );

	for ( const viewport of VIEWPORTS ) {
		test( `the gutters run to both screen edges at ${ viewport.name }`, async ( {
			page,
		} ) => {
			// The point of the breakout: the peeked neighbours fill the screen
			// either side of the slides rather than stopping at the edge of the
			// content column. Measured at every width because the room outside
			// the column is what varies, and it is measured per side at runtime.
			await page.setViewportSize( viewport );
			await gotoKitchenSink( page );

			const el = slider( page, 'Peek' );
			await el.scrollIntoViewIfNeeded();

			const edges = await el.evaluate( ( node ) => {
				const rect = node
					.querySelector( ':scope > .swiper' )
					.getBoundingClientRect();

				return {
					left: rect.left,
					right: rect.right,
					pageWidth: document.documentElement.clientWidth,
					blockLeft: node.getBoundingClientRect().left,
				};
			} );

			// A block already at the screen edge has nothing to break out into,
			// so this only asserts a reach where there was room to reach.
			expect( edges.blockLeft ).toBeGreaterThan( 0 );

			// Flush with both edges, and — the 2.5.1 line — not past them.
			expect( edges.left ).toBeGreaterThanOrEqual( -1 );
			expect( edges.left ).toBeLessThanOrEqual( 1 );
			expect( edges.right ).toBeGreaterThanOrEqual( edges.pageWidth - 1 );
			expect( edges.right ).toBeLessThanOrEqual( edges.pageWidth + 1 );
		} );
	}

	test( 'a neighbour is visible in the gutter', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Peek' );
		await el.scrollIntoViewIfNeeded();

		// The point of the mode: on the first slide, the next one shows in the
		// trailing gutter rather than being clipped away entirely.
		const visible = await el.evaluate( ( node ) => {
			const viewport = node.querySelector( ':scope > .swiper' );
			const rect = viewport.getBoundingClientRect();
			const padEnd = parseFloat(
				getComputedStyle( viewport ).paddingInlineEnd,
			);

			return [
				...node.querySelectorAll(
					':scope > .swiper > .swiper-wrapper > .swiper-slide',
				),
			].some( ( slide ) => {
				const own = slide.getBoundingClientRect();

				return (
					own.left < rect.right && own.left > rect.right - padEnd - 1
				);
			} );
		} );

		expect( visible ).toBe( true );
	} );

	test( 'a looping peek fills both gutters from the first paint', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Peek loop' );
		await el.scrollIntoViewIfNeeded();
		await page.waitForTimeout( 300 );

		// Swiper only wraps slides round in the direction of travel, so on load
		// nothing sat before the first slide and the slider opened with one
		// blank gutter. Both sides must hold a slide.
		const gutters = await occupiedGutters( el );

		expect( gutters.leading ).toBe( true );
		expect( gutters.trailing ).toBe( true );
	} );

	/** Both gutters filled, with the slider at rest. */
	const FILLED = { leading: true, trailing: true, moving: false };

	test( 'a two-slide peek keeps its one peeked slide on the same side', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Peek loop pair' );
		await el.scrollIntoViewIfNeeded();

		// Two slides leave one over, so one gutter is always empty. Which one
		// has to stay put: Swiper's own wrap left the spare wherever the last
		// move happened to put it, and the peeked slide hopped from side to
		// side as the visitor went.
		const resting = [ await occupiedGutters( el ) ];

		for ( const direction of [ 'next', 'next', 'prev', 'next' ] ) {
			await el.locator( `.glidepress-slider__${ direction }` ).click();
			await page.waitForTimeout( 600 );
			resting.push( await occupiedGutters( el ) );
		}

		// The peek exists at all…
		expect( resting[ 0 ].trailing ).toBe( true );
		// …and every stop looks like the first.
		for ( const state of resting ) {
			expect( state ).toEqual( resting[ 0 ] );
		}
	} );

	for ( const label of [ 'Peek loop', 'Peek loop tight' ] ) {
		for ( const direction of [ 'next', 'prev' ] ) {
			test( `"${ label }" has the ${ direction } gutter filled before it moves there`, async ( {
				page,
			} ) => {
				await gotoKitchenSink( page );

				const el = slider( page, label );
				await el.scrollIntoViewIfNeeded();

				// Swiper wraps the run for a move on its way into it and sizes
				// that against the viewport, which stops at the gutters — so the
				// slide belonging in the gutter ahead was only wrapped in once
				// the move had finished, and appeared out of nowhere with the
				// slider already at rest. It has to be in the run for the whole
				// move, not fetched at the end of it.
				const watching = blankFramesAhead( el, direction );
				await el.locator( `.glidepress-slider__${ direction }` ).click();

				expect( await watching ).toBe( 0 );
			} );
		}
	}

	for ( const label of [ 'Peek loop', 'Peek loop tight' ] ) {
		test( `"${ label }" keeps both gutters filled as it advances`, async ( {
			page,
		} ) => {
			await gotoKitchenSink( page );

			const el = slider( page, label );
			await el.scrollIntoViewIfNeeded();

			// Swiper wraps the run on its way *into* a move and measures only
			// the viewport, so the gutter on the far side of the slide it is
			// moving onto came up blank — for a slide count with no buffer to
			// spare, permanently. Round the whole loop and back to the start.
			const count = await slides( el ).count();

			for ( let step = 0; step < count; step++ ) {
				await el.locator( '.glidepress-slider__next' ).click();
				await expect
					.poll( () => occupiedGutters( el ) )
					.toEqual( FILLED );
			}
		} );
	}
} );

test.describe( 'alignment', () => {
	test( 'a full-width slider reaches both screen edges', async ( { page } ) => {
		// The 2.6.0 fix: the block pinned its own width to the content column,
		// so a theme's full-width margins had nothing to widen against and it
		// sat one page gutter short of one edge.
		await gotoKitchenSink( page );

		const el = slider( page, 'Full' );
		await el.scrollIntoViewIfNeeded();

		const rect = await box( el );
		const viewportWidth = page.viewportSize().width;

		expect( rect.x ).toBeLessThanOrEqual( 1 );
		expect( rect.width ).toBeGreaterThanOrEqual( viewportWidth - 2 );
	} );

	test( 'a wide slider is wider than a default one but not full-bleed', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );

		const wide = await box( slider( page, 'Wide' ) );
		const normal = await box( slider( page, 'Defaults' ) );
		const viewportWidth = page.viewportSize().width;

		expect( wide.width ).toBeGreaterThan( normal.width );
		expect( wide.width ).toBeLessThan( viewportWidth );
	} );
} );

test.describe( 'gutter arrow placement', () => {
	test( 'pagination spans the slides, not the whole slider', async ( {
		page,
	} ) => {
		// The 2.6.1 regression: gutter mode narrows the slider to open a column
		// for each arrow, but the pagination kept reaching for the slider's own
		// edges, so it ran on underneath both arrows.
		await gotoKitchenSink( page );

		const el = slider( page, 'Gutter arrows' );
		await el.scrollIntoViewIfNeeded();

		const viewport = await box( el.locator( ':scope > .swiper' ) );
		const pagination = await box(
			el.locator( '.glidepress-slider__pagination' ),
		);

		// Within a couple of pixels of the slide area on both edges.
		expect( Math.abs( pagination.x - viewport.x ) ).toBeLessThanOrEqual( 3 );
		expect(
			Math.abs(
				pagination.x + pagination.width - ( viewport.x + viewport.width ),
			),
		).toBeLessThanOrEqual( 3 );
	} );

	test( 'the arrows sit outside the slides', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Gutter arrows' );
		await el.scrollIntoViewIfNeeded();

		const viewport = await box( el.locator( ':scope > .swiper' ) );
		const prev = await box( el.locator( '.glidepress-slider__prev' ) );
		const next = await box( el.locator( '.glidepress-slider__next' ) );

		expect( prev.x + prev.width ).toBeLessThanOrEqual( viewport.x + 1 );
		expect( next.x ).toBeGreaterThanOrEqual(
			viewport.x + viewport.width - 1,
		);
	} );

	test( 'the pause button does not overlap the next arrow', async ( {
		page,
	} ) => {
		// Also 2.6.1: the toggle sat out in the gutter, in exactly the space the
		// arrow occupies, so the two overlapped on a short slider.
		await gotoKitchenSink( page );

		const el = slider( page, 'Gutter autoplay' );
		await el.scrollIntoViewIfNeeded();

		const toggle = await box(
			el.locator( '.glidepress-slider__autoplay-toggle' ),
		);
		const next = await box( el.locator( '.glidepress-slider__next' ) );

		// Two boxes that must not intersect at all.
		const overlaps =
			toggle.x < next.x + next.width &&
			toggle.x + toggle.width > next.x &&
			toggle.y < next.y + next.height &&
			toggle.y + toggle.height > next.y;

		expect( overlaps ).toBe( false );

		// And the fix's actual rule: the toggle sits inside the slide area,
		// at the same inset it keeps in every other mode.
		const viewport = await box( el.locator( ':scope > .swiper' ) );
		expect( toggle.x + toggle.width ).toBeLessThanOrEqual(
			viewport.x + viewport.width + 1,
		);
	} );
} );

test.describe( 'inset arrows', () => {
	test( 'gradients fill the arrows’ room instead of repeating into it', async ( { page } ) => {
		await gotoKitchenSink( page );

		const origins = await slider( page, 'Inset gradients' ).evaluate( ( el ) =>
			[ ...el.querySelectorAll( '.swiper-slide, .wp-block-glidepress-overlay' ) ]
				.map( ( node ) => getComputedStyle( node ) )
				.filter( ( style ) => style.backgroundImage !== 'none' )
				.map( ( style ) => [ parseFloat( style.borderLeftWidth ) > 0, style.backgroundOrigin ] ),
		);

		expect( origins ).toEqual( [
			[ true, 'border-box' ],
			[ true, 'border-box' ],
		] );
	} );
} );

test.describe( 'frame', () => {
	test( 'is drawn on the viewport around the slides, not on the block', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Framed' );
		await el.scrollIntoViewIfNeeded();
		await expect( el ).toHaveAttribute( 'data-glidepress-slider-ready', 'true' );

		const boxes = await el.evaluate( ( node ) => {
			const viewport = node.querySelector( ':scope > .swiper' );
			const slide = viewport.querySelector( ':scope > .swiper-wrapper > .swiper-slide' );
			const root = getComputedStyle( node );
			const frame = getComputedStyle( viewport );

			return {
				root: [ root.backgroundColor, root.borderTopWidth, root.boxShadow ],
				frame: {
					background: frame.backgroundColor,
					border: frame.borderTopWidth,
					radius: frame.borderTopLeftRadius,
					padTop: frame.paddingTop,
					padBottom: frame.paddingBottom,
					padInline: [ frame.paddingLeft, frame.paddingRight ],
				},
				shadow: frame.boxShadow,
				slideWidth: slide.getBoundingClientRect().width,
				contentWidth: viewport.clientWidth,
				slideTop: slide.getBoundingClientRect().top - viewport.getBoundingClientRect().top,
			};
		} );

		expect( boxes.root ).toEqual( [ 'rgba(0, 0, 0, 0)', '0px', 'none' ] );
		expect( boxes.frame ).toEqual( {
			background: 'rgb(255, 244, 214)',
			border: '3px',
			radius: '16px',
			padTop: '24px',
			padBottom: '24px',
			padInline: [ '0px', '0px' ],
		} );
		expect( boxes.shadow ).not.toBe( 'none' );
		// Swiper sizes the slides to the box inside the border; they start below border and padding.
		expect( Math.abs( boxes.slideWidth - boxes.contentWidth ) ).toBeLessThanOrEqual( 1 );
		expect( Math.abs( boxes.slideTop - 27 ) ).toBeLessThanOrEqual( 1 );
	} );

	test( 'leaves a peeking slider’s gutters running to the screen edges', async ( { page } ) => {
		await page.setViewportSize( { width: 1280, height: 900 } );
		await gotoKitchenSink( page );

		const el = slider( page, 'Framed peek' );
		await el.scrollIntoViewIfNeeded();
		await expect( el ).toHaveAttribute( 'data-glidepress-slider-ready', 'true' );

		const edges = await el.evaluate( ( node ) => {
			const viewport = node.querySelector( ':scope > .swiper' );
			const rect = viewport.getBoundingClientRect();
			const style = getComputedStyle( viewport );

			return {
				left: rect.left,
				right: rect.right,
				pageWidth: document.documentElement.clientWidth,
				padStart: parseFloat( style.paddingInlineStart ),
				padTop: style.paddingTop,
			};
		} );

		expect( edges.left ).toBeGreaterThanOrEqual( -1 );
		expect( edges.left ).toBeLessThanOrEqual( 1 );
		expect( edges.right ).toBeGreaterThanOrEqual( edges.pageWidth - 1 );
		expect( edges.right ).toBeLessThanOrEqual( edges.pageWidth + 1 );
		expect( edges.padStart ).toBeGreaterThan( 0 );
		expect( edges.padTop ).toBe( '16px' );
		await expectNoHorizontalOverflow( page );
	} );
} );

test.describe( 'equal height', () => {
	test( 'stretches every slide to the tallest', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Equal height' );
		await el.scrollIntoViewIfNeeded();

		const heights = await slides( el ).evaluateAll( ( nodes ) =>
			nodes.map( ( node ) => Math.round( node.getBoundingClientRect().height ) ),
		);

		expect( heights.length ).toBeGreaterThan( 1 );
		expect( new Set( heights ).size ).toBe( 1 );
	} );

	test( 'does not multiply a multi-block slide’s height', async ( { page } ) => {
		// The 2.7.0 fix: equal-height mode stretched *every* block in a slide to
		// the full slide height, so a slide holding a heading and a paragraph
		// overflowed by a multiple of its own height.
		await gotoKitchenSink( page );

		const el = slider( page, 'Equal height' );
		await el.scrollIntoViewIfNeeded();

		const overflow = await el.evaluate( ( node ) => {
			const active = node.querySelector(
				':scope > .swiper > .swiper-wrapper > .swiper-slide.swiper-slide-active',
			);
			const children = [ ...active.children ];
			const slideHeight = active.getBoundingClientRect().height;
			const contentHeight = children.reduce(
				( total, child ) => total + child.getBoundingClientRect().height,
				0,
			);

			return { slideHeight, contentHeight };
		} );

		// Content must fit inside the slide, not stack to several times its height.
		expect( overflow.contentHeight ).toBeLessThanOrEqual(
			overflow.slideHeight + 2,
		);
	} );
} );

/**
 * The widest stretch of the screen's width a slider leaves without a slide, in
 * every frame for ~900ms, minus the gap it puts between slides on purpose.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<number>} The worst hole seen, in px.
 */
function widestHole( sliderEl ) {
	return sliderEl.evaluate(
		( node ) =>
			new Promise( ( resolve ) => {
				const swiper = node.querySelector( ':scope > .swiper' ).swiper;
				const space = Number( swiper.params.spaceBetween ) || 0;
				const started = performance.now();
				let worst = 0;

				const tick = () => {
					const width = document.documentElement.clientWidth;
					const origin = swiper.wrapperEl.getBoundingClientRect().left;
					const spans = [ ...swiper.slides ]
						// Layout boxes, not bounding rects: the peek emphasis scales the
						// peeked slides down, which would read as a hole beside each.
						.map( ( slide ) => [
							origin + slide.offsetLeft,
							origin + slide.offsetLeft + slide.offsetWidth,
						] )
						.map( ( [ left, right ] ) => [ Math.max( 0, left ), Math.min( width, right ) ] )
						.filter( ( [ left, right ] ) => right > left )
						.sort( ( a, b ) => a[ 0 ] - b[ 0 ] );

					let reached = 0;
					for ( const [ left, right ] of spans ) {
						worst = Math.max( worst, left - reached - space );
						reached = Math.max( reached, right );
					}
					worst = Math.max( worst, width - reached - space );

					if ( performance.now() - started > 900 ) {
						resolve( Math.round( worst ) );
						return;
					}
					requestAnimationFrame( tick );
				};

				requestAnimationFrame( tick );
			} ),
	);
}

test.describe( 'wide screens', () => {
	// A 4K screen: five slides on a 1280px-wide column, gutters out to the edges.
	test.use( { viewport: { width: 3840, height: 1600 } } );

	for ( const label of [ 'Peek loop', 'Peek loop tight', 'Peek loop pair' ] ) {
		test( `"${ label }" fills the screen edge to edge while it loops`, async ( {
			page,
		} ) => {
			// Swiper keeps only a few slides wrapped either side of its viewport,
			// and five slides may not span the screen at all, so slides appeared
			// and vanished inside the gutters with holes of up to 912px between
			// them. track.js raises the buffer and repeats the slides; this also
			// catches a Swiper release that changes the internals it relies on.
			await gotoKitchenSink( page );

			const el = slider( page, label );
			await el.scrollIntoViewIfNeeded();
			await page.waitForTimeout( 300 );

			const count = await slides( el ).count();
			const holes = [];

			for ( const direction of [ 'next', 'prev' ] ) {
				for ( let step = 0; step < count + 1; step++ ) {
					const watching = widestHole( el );
					await el.locator( `.glidepress-slider__${ direction }` ).click();
					holes.push( await watching );
				}
			}

			expect( Math.max( ...holes ) ).toBeLessThanOrEqual( 2 );
		} );
	}
} );

test.describe( 'palette colours', () => {
	test( 'follow the theme palette', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Palette colours' );
		await el.scrollIntoViewIfNeeded();
		const arrow = el.locator( ':scope > .glidepress-slider__next' );
		const colors = () =>
			arrow.evaluate( ( node ) => {
				const style = getComputedStyle( node );
				return { color: style.color, background: style.backgroundColor };
			} );

		const before = await colors();
		const theme = await page.evaluate( () => {
			const probe = document.createElement( 'span' );
			probe.style.color = 'var(--wp--preset--color--base)';
			probe.style.backgroundColor = 'var(--wp--preset--color--contrast)';
			document.body.append( probe );
			const style = getComputedStyle( probe );
			return { color: style.color, background: style.backgroundColor };
		} );
		expect( before ).toEqual( theme );

		// What editing the palette in the Site Editor does to the page's presets.
		await page.evaluate( () =>
			document.body.style.setProperty( '--wp--preset--color--contrast', 'rgb(200, 0, 0)' ),
		);
		expect( ( await colors() ).background ).toBe( 'rgb(200, 0, 0)' );
	} );
} );
