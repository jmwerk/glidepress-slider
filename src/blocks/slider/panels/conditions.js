/**
 * When a descriptor's control shows (`showIf`), shared by every panel.
 */
import { sliderTypeOf, TICKER } from '../slider-type';

// Effects other than 'slide' show exactly one slide at a time.
export const isSlideEffect = ( { effect } ) => effect === 'slide';

export const typeIs =
	( ...types ) =>
		( attributes ) =>
			types.includes( sliderTypeOf( attributes ) );

export const isTicker = typeIs( TICKER );
export const notTicker = ( attributes ) => ! isTicker( attributes );
export const whenAutoplay = ( attributes ) => attributes.autoplay && notTicker( attributes );

// Kept visible while on, so a setting the current type does not use can still be turned off.
export const unlessOn =
	( attribute, test ) =>
		( attributes ) =>
			test( attributes ) || !! attributes[ attribute ];
