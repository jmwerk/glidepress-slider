/**
 * The thumbnail strip: one button per slide, under the slider, that jumps to it.
 *
 * Built at runtime from the rendered slides rather than saved, so it covers
 * slides only the server knows (Query Slides) and follows the responsive
 * rebuilds that drop slides hidden on the current device. A plain row of
 * buttons rather than a second Swiper with the Thumbs module: lighter, and a
 * button per slide is already the accessible shape.
 */

import { text } from './strings';

/**
 * The picture that stands for a slide: its own first image, else the
 * background the slide block serialises inline.
 *
 * @param {HTMLElement} slide    The slide element.
 * @param {HTMLElement} sliderEl Its slider, so a nested slider's images are skipped.
 * @return {{src: string, srcset?: string}|null} The source, or null for none.
 */
export function thumbnailSource( slide, sliderEl ) {
	const img = [ ...slide.querySelectorAll( 'img' ) ].find(
		( el ) =>
			el.closest( '.glidepress-slider' ) === sliderEl &&
			( el.currentSrc || el.getAttribute( 'src' ) ),
	);

	if ( img ) {
		return {
			src: img.currentSrc || img.getAttribute( 'src' ),
			...( img.getAttribute( 'srcset' ) && {
				srcset: img.getAttribute( 'srcset' ),
			} ),
		};
	}

	const match = /url\(\s*(['"]?)(.*?)\1\s*\)/.exec(
		slide.style?.backgroundImage ?? '',
	);

	return match?.[ 2 ] ? { src: match[ 2 ] } : null;
}

/**
 * Slides in their real order. Loop mode moves the elements around inside the
 * wrapper, but keeps each one's original position in `data-swiper-slide-index`.
 *
 * @param {import('swiper').Swiper} swiper
 * @return {HTMLElement[]} One element per real slide.
 */
function realSlides( swiper ) {
	const position = ( slide, fallback ) => {
		const value = slide.getAttribute( 'data-swiper-slide-index' );
		return value === null ? fallback : Number( value );
	};

	return [ ...swiper.slides ]
		.map( ( slide, index ) => ( { slide, at: position( slide, index ) } ) )
		.sort( ( a, b ) => a.at - b.at )
		.map( ( { slide } ) => slide );
}

/**
 * Build the strip for one Swiper instance and keep it on the active slide.
 * Removed again with the instance, so a responsive rebuild starts clean.
 *
 * @param {import('swiper').Swiper} swiper
 * @param {HTMLElement}             sliderEl Block root to append it to.
 * @return {HTMLElement} The strip.
 */
export function setupThumbnails( swiper, sliderEl ) {
	const strip = document.createElement( 'div' );
	strip.className = 'glidepress-slider__thumbs';
	strip.setAttribute( 'role', 'group' );
	strip.setAttribute( 'aria-label', text( 'thumbnails' ) );

	// The thumbnail last pressed. Swiper settles a multi-up slider on the start of a
	// group, or on the last place it can scroll to, so the active slide may not be it.
	let chosen = null;

	const size =
		window
			.getComputedStyle( sliderEl )
			.getPropertyValue( '--thumb-size' )
			.trim() || '64px';

	const buttons = realSlides( swiper ).map( ( slide, index ) => {
		const button = document.createElement( 'button' );
		button.type = 'button';
		button.className = 'glidepress-slider__thumb';
		button.setAttribute( 'aria-label', text( 'goTo', index + 1 ) );

		const source = thumbnailSource( slide, sliderEl );
		if ( source ) {
			const img = document.createElement( 'img' );
			img.alt = '';
			img.loading = 'lazy';
			img.decoding = 'async';
			if ( source.srcset ) {
				// Lets the browser pick a small candidate instead of the full image.
				img.srcset = source.srcset;
				img.sizes = size;
			}
			img.src = source.src;
			button.append( img );
		} else {
			button.textContent = String( index + 1 );
		}

		button.addEventListener( 'click', () => {
			chosen = index;
			if ( swiper.params.loop ) {
				swiper.slideToLoop( index );
			} else {
				swiper.slideTo( index );
			}
			// Already in view: Swiper may not move, and then no slideChange follows.
			sync();
		} );

		strip.append( button );
		return button;
	} );

	function sync() {
		const first = swiper.realIndex ?? swiper.activeIndex;
		const perView = Math.ceil( Number( swiper.params.slidesPerView ) ) || 1;
		const offset = ( index ) =>
			swiper.params.loop
				? ( index - first + buttons.length ) % buttons.length
				: index - first;
		const onScreen = ( index ) => offset( index ) >= 0 && offset( index ) < perView;

		if ( chosen !== null && ! onScreen( chosen ) ) {
			chosen = null;
		}

		const active = chosen ?? first;

		buttons.forEach( ( button, index ) => {
			if ( index === active ) {
				button.setAttribute( 'aria-current', 'true' );
			} else {
				button.removeAttribute( 'aria-current' );
			}
		} );

		// Scrolls the strip only, never the page: scrollIntoView could yank a
		// visitor who has scrolled away back to an autoplaying slider.
		const current = buttons[ active ];
		if ( current && strip.scrollWidth > strip.clientWidth ) {
			const box = strip.getBoundingClientRect();
			const rect = current.getBoundingClientRect();
			if ( rect.left < box.left ) {
				strip.scrollBy( { left: rect.left - box.left } );
			} else if ( rect.right > box.right ) {
				strip.scrollBy( { left: rect.right - box.right } );
			}
		}
	}

	sliderEl.append( strip );
	sync();
	swiper.on( 'slideChange', sync );
	swiper.on( 'destroy', () => {
		swiper.off( 'slideChange', sync );
		strip.remove();
	} );

	return strip;
}
