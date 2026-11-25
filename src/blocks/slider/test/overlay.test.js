import { liftOverlays } from '../overlay';

describe( 'liftOverlays', () => {
	it( 'moves the slider’s own fixed content out of the track, before the arrows', () => {
		document.body.innerHTML = `
			<div class="glidepress-slider">
				<div class="swiper"><div class="swiper-wrapper">
					<div class="swiper-slide">A</div>
					<div class="wp-block-glidepress-overlay">Fixed</div>
					<div class="swiper-slide">
						<div class="glidepress-slider"><div class="swiper"><div class="swiper-wrapper">
							<div class="wp-block-glidepress-overlay">Nested</div>
						</div></div></div>
					</div>
				</div></div>
				<button class="glidepress-slider__prev"></button>
			</div>`;
		const swiperEl = document.querySelector( '.swiper' );

		liftOverlays( swiperEl, swiperEl.firstElementChild );

		const root = document.querySelector( '.glidepress-slider' );
		expect( [ ...root.children ].map( ( el ) => el.className ) ).toEqual( [
			'swiper',
			'wp-block-glidepress-overlay',
			'glidepress-slider__prev',
		] );
		// A nested slider's fixed content is left for that slider to lift.
		expect(
			document.querySelector( '.swiper-slide .swiper-wrapper > .wp-block-glidepress-overlay' ),
		).not.toBeNull();
	} );
} );
