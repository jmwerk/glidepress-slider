/**
 * Unit tests for the Query Slides block's editor side.
 *
 * The block is dynamic, so what it saves is only its template — but that still
 * has to round-trip valid inside a slider, and must add no wrapper of its own:
 * PHP renders each post's copy straight into the track, and the stored markup
 * is what the editor's live preview serializes.
 */

import { createBlock, parse, serialize } from '@wordpress/blocks';

import { restQuery } from '../edit';
import {
	registerBlocks,
	unregisterAllBlocks,
} from '../../test/support/register';

beforeAll( registerBlocks );
afterAll( unregisterAllBlocks );

const DEFAULTS = {
	perPage: 6,
	offset: 0,
	orderBy: 'date',
	order: 'desc',
	categories: [],
	excludeCurrent: true,
};

/**
 * @return {Object} A slider holding a static slide and a Query Slides block.
 */
function sliderWithQuery() {
	return createBlock( 'glidepress/slider', {}, [
		createBlock( 'glidepress/slide', {}, [
			createBlock( 'core/paragraph', { content: 'Static' } ),
		] ),
		createBlock( 'glidepress/query', { perPage: 3 }, [
			createBlock( 'glidepress/slide', {}, [
				createBlock( 'core/paragraph', { content: 'Template' } ),
			] ),
		] ),
	] );
}

describe( 'serialization', () => {
	it( 'round-trips valid inside a slider', () => {
		const markup = serialize( sliderWithQuery() );
		const [ slider ] = parse( markup );

		expect( slider.isValid ).toBe( true );
		expect( slider.innerBlocks[ 1 ].name ).toBe( 'glidepress/query' );
		expect( slider.innerBlocks[ 1 ].isValid ).toBe( true );
		expect( slider.innerBlocks[ 1 ].attributes.perPage ).toBe( 3 );
		expect( serialize( slider ) ).toBe( markup );
	} );

	it( 'saves its template with no wrapper element', () => {
		const markup = serialize(
			createBlock( 'glidepress/query', {}, [
				createBlock( 'glidepress/slide' ),
			] ),
		);

		expect(
			markup
				.replace( /<!-- \/?wp:glidepress\/query[^>]*-->/g, '' )
				.trim(),
		).toMatch( /^<!-- wp:glidepress\/slide -->\s*<div class="wp-block-glidepress-slide swiper-slide"/ );
	} );
} );

describe( 'restQuery', () => {
	it( 'asks the REST API for what WP_Query will be asked for', () => {
		expect( restQuery( DEFAULTS, null ) ).toEqual( {
			per_page: 6,
			offset: 0,
			orderby: 'date',
			order: 'desc',
			status: 'publish',
		} );
	} );

	it( 'passes categories and the excluded post only when set', () => {
		expect(
			restQuery( { ...DEFAULTS, categories: [ 4, 9 ] }, 12 ),
		).toMatchObject( { categories: [ 4, 9 ], exclude: [ 12 ] } );

		expect(
			restQuery( { ...DEFAULTS, excludeCurrent: false }, 12 ),
		).not.toHaveProperty( 'exclude' );
	} );
} );
