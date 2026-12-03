import { coversMatch, slideAttributesFromCover } from '../cover';

describe( 'Cover to slide', () => {
	it( 'carries the image, focal point, height and content position', () => {
		expect(
			slideAttributesFromCover( {
				id: 7,
				url: 'https://example.test/a.jpg',
				focalPoint: { x: 0.25, y: 0.8 },
				minHeight: 60,
				minHeightUnit: 'vh',
				contentPosition: 'bottom left',
				dimRatio: 50,
			} ),
		).toEqual( {
			style: {
				background: {
					backgroundImage: {
						id: 7,
						url: 'https://example.test/a.jpg',
						source: 'file',
					},
					backgroundPosition: '25% 80%',
				},
			},
			slideHeight: '60vh',
			contentPosition: 'bottom left',
		} );
	} );

	it( 'turns an image-less Cover’s overlay into the slide colour', () => {
		expect( slideAttributesFromCover( { overlayColor: 'primary' } ) ).toEqual( {
			backgroundColor: 'primary',
		} );
		expect(
			slideAttributesFromCover( { customOverlayColor: '#123456', customGradient: 'linear-gradient(red,blue)' } ),
		).toEqual( {
			style: { color: { background: '#123456', gradient: 'linear-gradient(red,blue)' } },
		} );
	} );

	it( 'keeps the overlay colour out when there is an image', () => {
		expect(
			slideAttributesFromCover( { url: 'https://example.test/a.jpg', overlayColor: 'black' } ),
		).not.toHaveProperty( 'backgroundColor' );
	} );

	it( 'is not offered for a video Cover', () => {
		expect( coversMatch( [ { backgroundType: 'image' }, {} ] ) ).toBe( true );
		expect( coversMatch( [ { backgroundType: 'video' } ] ) ).toBe( false );
	} );
} );
