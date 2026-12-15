/**
 * Unit tests for the Query Slides block's editor side.
 *
 * The block is dynamic, so what it saves is only its template — but that still
 * has to round-trip valid inside a slider, and must add no wrapper of its own:
 * PHP renders each post's copy straight into the track, and the stored markup
 * is what the editor's live preview serializes.
 */

import { createBlock, parse, serialize } from '@wordpress/blocks';

import {
	previewAttributes,
	previewPosts,
	previewQueries,
	recordLabels,
	restQuery,
} from '../edit';
import { includeIds, maxPosts, taxTerms } from '../limits';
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
	taxQuery: {},
	postType: 'post',
	stickyFirst: false,
	include: [],
};

/** The post type's taxonomies, as the REST API lists them. */
const TAXONOMIES = [
	{ slug: 'category', rest_base: 'categories' },
	{ slug: 'post_tag', rest_base: 'tags' },
	{ slug: 'genre', rest_base: '' },
];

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
			restQuery( { ...DEFAULTS, categories: [ 4, 9 ] }, 12, TAXONOMIES ),
		).toMatchObject( { categories: [ 4, 9 ], exclude: [ 12 ] } );

		expect(
			restQuery( { ...DEFAULTS, excludeCurrent: false }, 12 ),
		).not.toHaveProperty( 'exclude' );
	} );
} );

describe( 'taxonomy filters', () => {
	it( 'asks REST for each taxonomy under its rest_base', () => {
		expect(
			restQuery(
				{ ...DEFAULTS, taxQuery: { post_tag: [ 3 ], genre: [ 5, 6 ] } },
				null,
				TAXONOMIES,
			),
		).toMatchObject( { tags: [ 3 ], genre: [ 5, 6 ] } );
	} );

	it( 'ignores taxonomies the post type does not have', () => {
		const query = restQuery(
			{ ...DEFAULTS, taxQuery: { product_cat: [ 3 ] }, categories: [ 4 ] },
			null,
			[],
		);

		expect( query ).not.toHaveProperty( 'product_cat' );
		expect( query ).not.toHaveProperty( 'categories' );
	} );

	it( 'reads the 2.x categories as category', () => {
		expect( taxTerms( { categories: [ 4 ] }, [ 'category' ] ) ).toEqual( {
			category: [ 4 ],
		} );
	} );

	it( 'lets taxQuery override the 2.x categories', () => {
		expect(
			taxTerms( { categories: [ 4 ], taxQuery: { category: [ 7 ] } }, [
				'category',
			] ),
		).toEqual( { category: [ 7 ] } );

		expect(
			taxTerms( { categories: [ 4 ], taxQuery: { category: [] } }, [
				'category',
			] ),
		).toEqual( {} );
	} );

	it( 'keeps only positive, distinct term IDs', () => {
		expect(
			taxTerms(
				{
					taxQuery: {
						post_tag: [ 3, 3, -1, 0, 1.5, '8' ],
						genre: 'nonsense',
					},
				},
				[ 'post_tag', 'genre' ],
			),
		).toEqual( { post_tag: [ 3 ] } );
	} );
} );

describe( 'order', () => {
	it( 'passes the REST API every order it knows', () => {
		for ( const orderBy of [ 'date', 'modified', 'title', 'menu_order' ] ) {
			expect( restQuery( { ...DEFAULTS, orderBy }, null ).orderby ).toBe(
				orderBy,
			);
		}
	} );

	it( 'previews a random order as newest first', () => {
		expect(
			restQuery( { ...DEFAULTS, orderBy: 'rand' }, null ),
		).toMatchObject( { orderby: 'date' } );
	} );
} );

describe( 'sticky posts first', () => {
	const sticky = { ...DEFAULTS, stickyFirst: true, perPage: 3, offset: 1 };

	it( 'takes one query unless it applies', () => {
		expect( previewQueries( DEFAULTS, null ) ).toHaveLength( 1 );
		expect(
			previewQueries( { ...sticky, postType: 'page' }, null ),
		).toHaveLength( 1 );
	} );

	it( 'asks for stickies and the rest, each from the start', () => {
		expect( previewQueries( sticky, null ) ).toEqual( [
			expect.objectContaining( { sticky: true, offset: 0, per_page: 4 } ),
			expect.objectContaining( { sticky: false, offset: 0, per_page: 4 } ),
		] );

		expect(
			previewQueries( { ...sticky, offset: 95, perPage: 20 }, null )[ 0 ]
				.per_page,
		).toBe( 100 );
	} );

	it( 'puts stickies first, then applies offset and count', () => {
		expect(
			previewPosts(
				[
					[ { id: 1 }, { id: 2 } ],
					[ { id: 3 }, { id: 4 }, { id: 5 } ],
				],
				sticky,
			),
		).toEqual( [ { id: 2 }, { id: 3 }, { id: 4 } ] );
	} );

	it( 'waits for both queries', () => {
		expect( previewPosts( [ [], null ], sticky ) ).toBeNull();
	} );
} );

describe( 'hand-picked posts', () => {
	it( 'asks for exactly those posts, in the order picked', () => {
		expect(
			restQuery(
				{
					...DEFAULTS,
					include: [ 9, 4, 7 ],
					offset: 3,
					orderBy: 'title',
					stickyFirst: true,
					taxQuery: { post_tag: [ 3 ] },
				},
				12,
				TAXONOMIES,
			),
		).toEqual( {
			include: [ 9, 4, 7 ],
			orderby: 'include',
			per_page: 3,
			status: 'publish',
		} );
	} );

	it( 'leaves the current post out, which WP_Query would not do beside `include`', () => {
		const picked = { ...DEFAULTS, include: [ 9, 12 ] };

		expect( restQuery( picked, 12 ) ).toMatchObject( { include: [ 9 ], per_page: 1 } );
		expect( restQuery( { ...picked, excludeCurrent: false }, 12 ).include ).toEqual( [ 9, 12 ] );
		// Nothing left: an empty `include` would bring back every post.
		expect( restQuery( { ...picked, include: [ 12 ] }, 12 ).include ).toEqual( [ 0 ] );
	} );

	it( 'takes one query even with sticky posts first on', () => {
		expect(
			previewQueries(
				{ ...DEFAULTS, include: [ 2 ], stickyFirst: true },
				null,
			),
		).toHaveLength( 1 );
	} );

	it( 'keeps positive, distinct IDs, at most the post count ceiling', () => {
		expect( includeIds( { include: [ 5, 5, -1, 0, 2.5, '3', 8 ] } ) ).toEqual(
			[ 5, 8 ],
		);
		expect(
			includeIds( { include: Array.from( { length: 60 }, ( _, i ) => i + 1 ) } ),
		).toHaveLength( 50 );
		expect( includeIds( { include: 'nonsense' } ) ).toEqual( [] );
	} );
} );

describe( 'recordLabels', () => {
	it( 'names posts by title and terms by name, decoded', () => {
		expect(
			recordLabels( [ { id: 1, title: { rendered: 'Tea &amp; cake' } } ], true ),
		).toEqual( { 1: 'Tea & cake' } );
		expect( recordLabels( [ { id: 2, name: 'News' } ], false ) ).toEqual( {
			2: 'News',
		} );
	} );

	it( 'tells apart records that share a name', () => {
		expect(
			recordLabels(
				[
					{ id: 1, title: { rendered: 'Hello' } },
					{ id: 2, title: { rendered: 'Hello' } },
					{ id: 3, title: { rendered: '' } },
				],
				true,
			),
		).toEqual( { 1: 'Hello (#1)', 2: 'Hello (#2)', 3: '(no title)' } );
	} );
} );

describe( 'previewAttributes', () => {
	it( 'leaves a block with its own query alone', () => {
		expect( previewAttributes( DEFAULTS, 4 ) ).toBe( DEFAULTS );
	} );

	it( 'previews an inheriting block as the blog’s latest posts', () => {
		expect(
			previewAttributes(
				{
					...DEFAULTS,
					inherit: true,
					postType: 'page',
					include: [ 3 ],
					taxQuery: { post_tag: [ 1 ] },
					offset: 4,
				},
				4,
			),
		).toMatchObject( {
			postType: 'post',
			perPage: 4,
			offset: 0,
			orderBy: 'date',
			order: 'desc',
			include: [],
			taxQuery: {},
			excludeCurrent: false,
		} );
	} );

	it( 'falls back to 10 posts when the Reading setting is unreadable', () => {
		expect(
			previewAttributes( { ...DEFAULTS, inherit: true }, undefined ).perPage,
		).toBe( 10 );
	} );
} );

describe( 'maxPosts', () => {
	afterEach( () => {
		delete globalThis.glidepressSliderQuery;
	} );

	it( 'is 50 unless PHP says otherwise', () => {
		expect( maxPosts() ).toBe( 50 );
	} );

	it( 'follows glidepress_slider_query_max, kept between 1 and 100', () => {
		globalThis.glidepressSliderQuery = { max: 30 };
		expect( maxPosts() ).toBe( 30 );
		expect(
			includeIds( { include: Array.from( { length: 40 }, ( _, i ) => i + 1 ) } ),
		).toHaveLength( 30 );

		globalThis.glidepressSliderQuery = { max: 400 };
		expect( maxPosts() ).toBe( 100 );

		globalThis.glidepressSliderQuery = { max: 0 };
		expect( maxPosts() ).toBe( 50 );
	} );
} );
