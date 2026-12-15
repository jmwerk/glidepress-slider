/**
 * The options a slider hands Swiper, from its sanitised config and the
 * controls it found in its own markup. Pure apart from reading the visitor's
 * strings, so the whole mapping is testable without building a slider.
 */
import {
	A11y,
	Autoplay,
	Keyboard,
	Navigation,
	Pagination,
} from 'swiper/modules';

import { text } from './strings';

/**
 * Positional rather than an options object: view.js loads on every page with a
 * slider, and the object costs bytes there that the names do not.
 *
 * @param {Object}       userConfig   From sanitizeSwiperConfig().
 * @param {?HTMLElement} prevEl       The slider's own previous arrow.
 * @param {?HTMLElement} nextEl       The slider's own next arrow.
 * @param {?HTMLElement} paginationEl The slider's own indicator.
 * @param {boolean}      isNested     Whether it sits in another slider's slide.
 * @param {boolean}      reduceMotion Whether the visitor prefers less motion.
 * @return {import('swiper').SwiperOptions} Options for `new Swiper()`.
 */
export function swiperOptions( userConfig, prevEl, nextEl, paginationEl, isNested, reduceMotion ) {
	const modules = [ A11y, Keyboard ];
	if ( prevEl && nextEl ) {
		modules.push( Navigation );
	}
	if ( paginationEl ) {
		modules.push( Pagination );
	}
	if ( userConfig.autoplay && ! userConfig.marquee ) {
		modules.push( Autoplay );
	}

	// Ours, not Swiper's: a marquee's autoplay is marquee.js, so Swiper gets neither.
	const {
		thumbnails: _thumbnails,
		marquee: _marquee,
		hashNavigation: _hashNavigation,
		shuffle: _shuffle,
		extensions: _extensions,
		...swiperParams
	} = userConfig;
	if ( userConfig.marquee ) {
		delete swiperParams.autoplay;
	}

	/** @type {import('swiper').SwiperOptions} */
	const config = {
		...swiperParams,
		modules,
		...( isNested && { nested: true } ),
		// Dragging a video's scrubber or volume would otherwise swipe the slide away.
		noSwipingSelector: 'video[controls], audio[controls]',
		a11y: {
			enabled: true,
			prevSlideMessage: text( 'previous' ),
			nextSlideMessage: text( 'next' ),
			// Announced into Swiper's live region when a keyboard visitor
			// activates an arrow at either end of a slider that does not loop.
			// Left unset they are announced in English however the site reads.
			firstSlideMessage: text( 'first' ),
			lastSlideMessage: text( 'last' ),
			// Kept as the fallback for a bullet this file did not render:
			// renderBullet below names its own, and Swiper stands down as
			// soon as that option is set.
			paginationBulletMessage: text( 'goTo', '{{index}}' ),
		},
		...( prevEl &&
			nextEl && {
			navigation: { prevEl, nextEl },
		} ),
		...( paginationEl && {
			pagination: {
				el: paginationEl,
				type: userConfig.paginationType,
				clickable: true,
				// Swiper only calls renderBullet for the bullets type; the
				// fraction/progressbar markup is Swiper's own, styled via CSS.
				...( userConfig.paginationType === 'bullets' && {
					// A bullet is an empty button, so its label has to be set
					// here: Swiper's A11y module skips labelling bullets
					// whenever renderBullet is supplied, taking the custom
					// markup to have named them itself. Built as a node so a
					// translation holding a quote is escaped rather than
					// breaking out of the attribute.
					renderBullet( index, className ) {
						const bullet = document.createElement( 'button' );
						bullet.type = 'button';
						bullet.className = className;
						bullet.setAttribute(
							'aria-label',
							text( 'goTo', index + 1 ),
						);

						return bullet.outerHTML;
					},
				} ),
			},
		} ),
	};

	// Reduced motion is a live visitor preference, never stored via save.js.
	// Collapsing `speed` to 1 (not 0, so Swiper still runs its transition
	// lifecycle) turns a manual slide change into a near-instant jump: a fast
	// crossfade reads fine for the fade effect, while flip/creative animate in 3D
	// and must jump.
	if ( reduceMotion ) {
		config.speed = 1;
	}

	return config;
}
