import { registerBlocks, unregisterAllBlocks } from '../../test/support/register';
import { slidesFromMedia } from '../media-slides';

beforeAll( registerBlocks );
afterAll( unregisterAllBlocks );

const image = ( id, extra = {} ) => ( {
	id,
	type: 'image',
	url: `https://example.org/${ id }.jpg`,
	width: 1600,
	height: 900,
	...extra,
} );

describe( 'slidesFromMedia', () => {
	it( 'makes one slide per image, the image as its background', () => {
		const slides = slidesFromMedia( [ image( 1, { caption: 'First' } ), image( 2 ) ] );

		expect( slides.map( ( slide ) => slide.name ) ).toEqual( [
			'glidepress/slide',
			'glidepress/slide',
		] );
		expect( slides[ 0 ].attributes.style.background.backgroundImage ).toMatchObject( {
			id: 1,
			url: 'https://example.org/1.jpg',
			source: 'file',
		} );
		expect( slides[ 0 ].attributes.backgroundAspectRatio ).toBe( '1600 / 900' );
		expect( String( slides[ 0 ].innerBlocks[ 0 ].attributes.content ) ).toBe( 'First' );
		// Kept even empty, or the slide's template would add an image placeholder.
		expect( slides[ 1 ].innerBlocks ).toHaveLength( 1 );
	} );

	it( 'makes one slide per file however often it was picked', () => {
		expect( slidesFromMedia( [ image( 1 ), image( 2 ), image( 1 ) ] ) ).toHaveLength( 2 );
	} );

	it( 'takes a single pick and skips anything that is not an image', () => {
		expect( slidesFromMedia( image( 3 ) ) ).toHaveLength( 1 );
		expect(
			slidesFromMedia( [ { id: 4, type: 'video', url: 'x.mp4' }, { id: 5 } ] ),
		).toEqual( [] );
	} );
} );

describe( 'unplacedMedia', () => {
	const { unplacedMedia } = require( '../media-slides' );

	it( 'skips placed files and inserts the rest before the next placed one', () => {
		const placed = { 2: 'slide-b' };
		const result = unplacedMedia(
			[ { id: 1 }, { id: 2 }, { id: 3 } ],
			( id ) => placed[ id ] ?? null,
		);

		expect( result ).toEqual( [
			{ item: { id: 1 }, before: 2 },
			{ item: { id: 3 }, before: null },
		] );
	} );
} );
