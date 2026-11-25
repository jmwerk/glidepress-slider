/**
 * Slide changes for a visitor who prefers reduced motion: a fade, not a jump.
 *
 * view.js collapses the transition speed to 1ms for them, which removes the
 * movement but turns every change into a hard cut. Fading the viewport out,
 * changing while it is invisible and fading back in reads as calm without
 * moving anything across the screen.
 *
 * Wraps the methods the arrows, pagination, keyboard, thumbnails and autoplay
 * call. Swiper's own repositioning — loop fixes, breakpoints, resizes, the end
 * of a drag the visitor is steering — goes straight through, as does any change
 * while the preference is off: it is read live on every call.
 */

/** The whole change, fade out plus fade in. */
export const FADE_MS = 800;

/**
 * @param {import('swiper').Swiper} swiper
 * @param {{matches: boolean}}      reducedMotion The live preference.
 * @param {number}                  [ms]          Length of the whole change.
 */
export function fadeThrough( swiper, reducedMotion, ms = FADE_MS ) {
	const box = swiper.el;

	if ( ! box ) {
		return;
	}

	const win = box.ownerDocument.defaultView;
	let passing = false;
	let fading = false;
	let dragging = false;

	swiper.on( 'touchEnd', () => {
		dragging = true;
		win.setTimeout( () => ( dragging = false ) );
	} );

	const wrap = ( name, instant ) => {
		if ( typeof swiper[ name ] !== 'function' ) {
			return;
		}

		const original = swiper[ name ].bind( swiper );

		swiper[ name ] = ( ...args ) => {
			if (
				passing ||
				dragging ||
				! reducedMotion.matches ||
				! swiper.initialized ||
				instant( args )
			) {
				return original( ...args );
			}

			// A second press mid-fade is dropped rather than queued.
			if ( fading ) {
				return false;
			}

			fading = true;
			box.style.transition = `opacity ${ ms / 2 }ms ease`;
			box.style.opacity = '0';

			win.setTimeout( () => {
				if ( ! swiper.destroyed ) {
					passing = true;
					try {
						original( ...args );
					} finally {
						passing = false;
					}
				}

				box.style.opacity = '';
				win.setTimeout( () => {
					fading = false;
					box.style.transition = '';
				}, ms / 2 );
			}, ms / 2 );

			return true;
		};
	};

	wrap( 'slideNext', () => false );
	wrap( 'slidePrev', () => false );
	wrap( 'slideToLoop', ( [ , speed ] ) => speed === 0 );
	// ( index, speed, runCallbacks, internal, initial )
	wrap(
		'slideTo',
		( [ , speed, runCallbacks, , initial ] ) =>
			speed === 0 || runCallbacks === false || Boolean( initial ),
	);
}
