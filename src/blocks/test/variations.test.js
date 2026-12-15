/**
 * Inserter variations set ordinary attribute values, so each must save the way
 * a slider configured by hand does: valid, and stable through a round trip.
 */
import {
	createBlock,
	createBlocksFromInnerBlocksTemplate,
	parse,
	serialize,
	store as blocksStore,
} from '@wordpress/blocks';
import { select } from '@wordpress/data';

import { VARIATIONS } from '../slider/variations';
import { registerBlocks, unregisterAllBlocks } from './support/register';

registerBlocks();

afterAll( unregisterAllBlocks );

const flatten = ( blocks ) =>
	blocks.flatMap( ( block ) => [ block, ...flatten( block.innerBlocks ) ] );

const insert = ( variation ) =>
	createBlock(
		'glidepress/slider',
		variation.attributes,
		createBlocksFromInnerBlocksTemplate(
			variation.innerBlocks ?? [ [ 'glidepress/slide' ], [ 'glidepress/slide' ] ],
		),
	);

describe.each( VARIATIONS.map( ( variation ) => [ variation.name, variation ] ) )(
	'%s variation',
	( name, variation ) => {
		it( 'is registered on the slider', () => {
			expect(
				select( blocksStore )
					.getBlockVariations( 'glidepress/slider' )
					.map( ( registered ) => registered.name ),
			).toContain( name );
		} );

		it( 'saves valid markup that survives a round trip', () => {
			const markup = serialize( insert( variation ) );
			const parsed = parse( markup );

			expect( flatten( parsed ).every( ( block ) => block.isValid ) ).toBe( true );
			expect( serialize( parsed ) ).toBe( markup );
		} );
	},
);

describe( 'new sliders', () => {
	const sliderVariations = () =>
		select( blocksStore ).getBlockVariations( 'glidepress/slider', 'inserter' );

	it( 'insert through a default variation, the block’s own name and icon', () => {
		const type = select( blocksStore ).getBlockType( 'glidepress/slider' );
		const fallback = select( blocksStore ).getDefaultBlockVariation( 'glidepress/slider', 'inserter' );

		expect( fallback ).toMatchObject( { name: 'slider', title: type.title, icon: 'slides' } );
	} );

	it( 'all start with equal heights, which block.json leaves off for saved posts', () => {
		expect(
			select( blocksStore ).getBlockType( 'glidepress/slider' ).attributes.equalHeight.default,
		).toBe( false );
		for ( const variation of sliderVariations() ) {
			expect( [ variation.name, variation.attributes.equalHeight ] ).toEqual( [
				variation.name,
				true,
			] );
		}
	} );
} );

describe( 'active variation', () => {
	const activeFor = ( attributes ) =>
		select( blocksStore ).getActiveBlockVariation( 'glidepress/slider', attributes )
			?.name;
	const defaults = ( variationName ) => ( {
		...Object.fromEntries(
			Object.entries(
				select( blocksStore ).getBlockType( 'glidepress/slider' ).attributes,
			).map( ( [ key, { default: value } ] ) => [ key, value ] ),
		),
		...VARIATIONS.find( ( { name } ) => name === variationName )?.attributes,
	} );

	it( 'names a carousel and a ticker', () => {
		expect( activeFor( defaults( 'carousel' ) ) ).toBe( 'carousel' );
		expect( activeFor( defaults( 'ticker' ) ) ).toBe( 'ticker' );
	} );

	it( 'leaves a plain slider unnamed', () => {
		expect( activeFor( defaults() ) ).toBeUndefined();
	} );
} );
