/**
 * Shape dividers sit flush along their slide's edge.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider } = require( './support/helpers' );

test( 'a divider spans its slide’s edge', async ( { page } ) => {
	await gotoKitchenSink( page );

	const slides = slider( page, 'Shape dividers' ).locator(
		':scope > .swiper > .swiper-wrapper > .swiper-slide',
	);
	// The slide's border box: an inset-arrow slider borders it with the arrows' room.
	const edges = ( slide ) =>
		slide.evaluate( ( node ) => {
			const box = node.getBoundingClientRect();
			return [ ...node.querySelectorAll( ':scope > .glidepress-slide__divider' ) ].map(
				( svg ) => {
					const r = svg.getBoundingClientRect();
					return {
						width: Math.round( r.width - box.width ),
						top: Math.round( r.top - box.top ),
						bottom: Math.round( box.bottom - r.bottom ),
						color: getComputedStyle( svg ).color,
					};
				},
			);
		} );

	const [ wave ] = await edges( slides.nth( 0 ) );
	expect( wave ).toMatchObject( { width: 0, bottom: -1, color: 'rgb(255, 255, 255)' } );

	const [ tilt ] = await edges( slides.nth( 1 ) );
	expect( tilt ).toMatchObject( { width: 0, top: -1 } );

	await expect( slides.nth( 2 ).locator( '.glidepress-slide__divider' ) ).toHaveCount( 0 );
} );
