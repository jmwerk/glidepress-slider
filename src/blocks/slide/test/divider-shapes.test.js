import { dividerMarkup, withDividers } from '../divider-shapes';

const WAVE_TOP =
	'<svg class="glidepress-slide__divider glidepress-slide__divider--top" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 60C300 120 900 0 1200 60V120H0Z" fill="currentColor"/></svg>';

const slide = ( attrs, inner = '<p>x</p>' ) =>
	`<!-- wp:glidepress/slide${ attrs ? ' ' + JSON.stringify( attrs ) : '' } -->` +
	`<div class="wp-block-glidepress-slide">${ inner }</div>` +
	'<!-- /wp:glidepress/slide -->';

describe( 'dividerMarkup', () => {
	it( 'prints what Slides.php prints', () => {
		expect( dividerMarkup( { dividerTop: 'wave' } ) ).toBe( WAVE_TOP );
	} );

	it( 'draws top then bottom, with a valid colour only', () => {
		const svgs = dividerMarkup( {
			dividerTop: 'tilt',
			dividerBottom: 'curve',
			dividerColor: '#ff0000',
		} );
		expect( svgs.indexOf( '--top' ) ).toBeLessThan( svgs.indexOf( '--bottom' ) );
		expect( svgs ).toContain( 'style="color:#ff0000"' );
		expect(
			dividerMarkup( { dividerTop: 'wave', dividerColor: 'red;x:y' } ),
		).toBe( WAVE_TOP );
		expect(
			dividerMarkup( {
				dividerTop: 'wave',
				dividerColor: 'var(--wp--preset--color--accent)',
			} ),
		).toContain( 'style="color:var(--wp--preset--color--accent)"' );
	} );

	it( 'ignores unknown shapes', () => {
		expect( dividerMarkup( { dividerTop: 'zigzag' } ) ).toBe( '' );
	} );
} );

describe( 'withDividers', () => {
	it( 'leaves markup without dividers untouched', () => {
		const markup = slide( null ) + slide( { linkUrl: 'https://a.test' } );
		expect( withDividers( markup ) ).toBe( markup );
	} );

	it( 'puts the SVGs before the slide’s closing tag', () => {
		expect( withDividers( slide( { dividerTop: 'wave' } ) ) ).toBe(
			'<!-- wp:glidepress/slide {"dividerTop":"wave"} -->' +
				`<div class="wp-block-glidepress-slide"><p>x</p>${ WAVE_TOP }</div>` +
				'<!-- /wp:glidepress/slide -->',
		);
	} );

	it( 'gives each slide of a nested slider its own dividers', () => {
		const inner =
			'<!-- wp:glidepress/slider --><div>' +
			slide( { dividerTop: 'wave' } ) +
			slide( null ) +
			'</div><!-- /wp:glidepress/slider -->';
		const html = withDividers( slide( { dividerBottom: 'tilt' }, inner ) );
		const doc = new window.DOMParser().parseFromString( html, 'text/html' );
		const slides = doc.querySelectorAll( '.wp-block-glidepress-slide' );

		const own = ( el ) =>
			[ ...el.children ]
				.filter( ( c ) => c.matches( 'svg' ) )
				.map( ( c ) => c.getAttribute( 'class' ).split( '--' )[ 1 ] );
		expect( [ ...slides ].map( own ) ).toEqual( [ [ 'bottom' ], [ 'top' ], [] ] );
	} );
} );
