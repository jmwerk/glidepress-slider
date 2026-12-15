/**
 * One slider answers the arrow keys at a time.
 *
 * Swiper's Keyboard module listens on the document and acts whenever its slider
 * is in the viewport, so two sliders on screen together would both move on one
 * keypress. Nested sliders already hand the keys between themselves (see
 * `gateKeyboardOnFocus` in view.js); this does the same between top-level ones.
 *
 * The slider holding the focus owns the keys. With the focus elsewhere and more
 * than one slider on screen, the one showing the most of itself does. With at
 * most one on screen nothing is switched off, so a lone slider behaves exactly
 * as Swiper alone would have it. A vertical slider answers only while focused: its keys
 * are up and down, which otherwise scroll the page.
 */

import { SELECTOR, ownElement } from './dom';

/** Focus inside one of these belongs to a dialog drawn over the page. */
const MODAL = '[aria-modal="true"], dialog[open]';

/**
 * @typedef {Object} KeyboardCandidate
 * @property {HTMLElement} el          Block root.
 * @property {number}      visibleArea On-screen area in px², 0 when off screen.
 * @property {boolean}     [vertical]  Pages up and down.
 */

/**
 * Which sliders should have their keyboard switched on.
 *
 * @param {KeyboardCandidate[]} candidates In document order.
 * @param {?Element}            focused    The focused element, if any.
 * @return {Set<HTMLElement>} The sliders to enable; every other is disabled.
 */
export function keyboardOwners( candidates, focused ) {
	const holder = candidates.find( ( { el } ) => focused && el.contains( focused ) );

	if ( holder ) {
		return new Set( [ holder.el ] );
	}

	// A modal over the page, such as core's image lightbox, has the keys: Swiper
	// listens on the document, so a slider behind it would move with them too.
	if ( focused?.closest?.( MODAL ) ) {
		return new Set();
	}

	const across = candidates.filter( ( { vertical } ) => ! vertical );
	const onScreen = across.filter( ( { visibleArea } ) => visibleArea > 0 );

	if ( onScreen.length <= 1 ) {
		return new Set( across.map( ( { el } ) => el ) );
	}

	// Ties go to the first in the document.
	const largest = onScreen.reduce( ( best, next ) =>
		next.visibleArea > best.visibleArea ? next : best,
	);

	return new Set( [ largest.el ] );
}

/** @type {Map<HTMLElement, number>} Registered sliders and their visible area. */
const registered = new Map();

let observer = null;
let listening = false;

const swiperOf = ( sliderEl ) => ownElement( sliderEl, '.swiper' )?.swiper;

/**
 * Whether focus sits in a nested slider of `sliderEl` that has the keys itself.
 *
 * @param {HTMLElement} sliderEl
 * @param {?Element}    focused
 * @return {boolean} True when the inner slider should keep the keys.
 */
function innerHoldsKeys( sliderEl, focused ) {
	const inner = focused?.closest?.( SELECTOR );

	return Boolean(
		inner &&
			inner !== sliderEl &&
			sliderEl.contains( inner ) &&
			swiperOf( inner )?.params?.keyboard?.enabled,
	);
}

/**
 * Switch each registered slider's keyboard on or off to match who owns the keys.
 */
export function assignKeyboard() {
	const ordered = [ ...registered.keys() ].sort( ( a, b ) =>
		// eslint-disable-next-line no-bitwise
		a.compareDocumentPosition( b ) & window.Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
	);
	const focused = ( ordered[ 0 ]?.ownerDocument ?? document ).activeElement;
	const owners = keyboardOwners(
		ordered.map( ( el ) => ( {
			el,
			visibleArea: registered.get( el ),
			vertical: swiperOf( el )?.params?.direction === 'vertical',
		} ) ),
		focused,
	);

	for ( const el of ordered ) {
		const keyboard = swiperOf( el )?.keyboard;

		if ( ! keyboard ) {
			continue;
		}

		if ( owners.has( el ) && ! innerHoldsKeys( el, focused ) ) {
			keyboard.enable();
		} else {
			keyboard.disable();
		}
	}
}

const onFocusOut = ( event ) => {
	// Focus moving to another element fires focusin as well; this is for leaving the page.
	if ( ! event.relatedTarget ) {
		assignKeyboard();
	}
};

/**
 * Take part in the keyboard handover. Call again after every (re)build.
 *
 * @param {HTMLElement} sliderEl A top-level slider with keyboard navigation on.
 * @return {() => void} Leaves the handover again.
 */
export function shareKeyboard( sliderEl ) {
	if ( ! registered.has( sliderEl ) ) {
		// Assumed on screen until told otherwise, as Swiper itself checks that.
		registered.set( sliderEl, 1 );

		if ( typeof window.IntersectionObserver !== 'undefined' ) {
			observer ??= new window.IntersectionObserver(
				( entries ) => {
					for ( const { target, isIntersecting, intersectionRect } of entries ) {
						if ( registered.has( target ) ) {
							registered.set(
								target,
								isIntersecting
									? Math.max( 1, intersectionRect.width * intersectionRect.height )
									: 0,
							);
						}
					}
					assignKeyboard();
				},
				{ threshold: [ 0, 0.25, 0.5, 0.75, 1 ] },
			);
			observer.observe( sliderEl );
		}

		if ( ! listening ) {
			listening = true;
			document.addEventListener( 'focusin', assignKeyboard );
			document.addEventListener( 'focusout', onFocusOut );
		}
	}

	assignKeyboard();

	return () => {
		registered.delete( sliderEl );
		observer?.unobserve( sliderEl );

		if ( registered.size === 0 && listening ) {
			listening = false;
			document.removeEventListener( 'focusin', assignKeyboard );
			document.removeEventListener( 'focusout', onFocusOut );
		}

		assignKeyboard();
	};
}
