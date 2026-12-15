import { takesSlideTimes } from '../autoplay-time';

describe( 'takesSlideTimes', () => {
	it( 'offers a slide its own time only while the slider autoplays slide by slide', () => {
		expect( takesSlideTimes( { autoplay: true } ) ).toBe( true );
		expect( takesSlideTimes( { autoplay: true, effect: 'fade' } ) ).toBe( true );
		expect( takesSlideTimes( { autoplay: false } ) ).toBe( false );
		expect( takesSlideTimes( null ) ).toBe( false );
	} );

	it( 'never for a ticker, which stops on no slide', () => {
		expect( takesSlideTimes( { autoplay: true, marquee: true } ) ).toBe( false );
	} );
} );
