/**
 * What is wrong with a slider, as data: what to say and, where there is one,
 * the fix. Reports only; nothing here writes to the block. An editor that
 * corrected content on sight would rewrite posts nobody meant to change.
 */
import { __, _n, sprintf } from '@wordpress/i18n';

import { TICKER, TIERS, sliderTypeOf, tierAttribute } from './slider-type';

const SLIDE = 'glidepress/slide';
export const FASTEST_READABLE = 3000;
// About what a visitor reads in five seconds: a slide with more wants longer on screen.
export const TEXT_HEAVY_WORDS = 25;
export const TEXT_HEAVY_TIME = 5000;
const QUERY = 'glidepress/query';

/**
 * @typedef {Object} Check
 * @property {string} id       Stable key.
 * @property {string} status   'error' or 'warning', as Notice takes it.
 * @property {string} message  What is wrong.
 * @property {string} [action] Fix: 'add-slide', 'pause-button', 'slow-autoplay'
 *                             or 'select'.
 * @property {string} [target] Block to select, for 'select'.
 */

const hasBackground = ( { attributes: a } ) =>
	!! (
		a.style?.background?.backgroundImage?.url ||
		a.style?.color?.background ||
		a.style?.color?.gradient ||
		a.backgroundColor ||
		a.gradient
	);

const isBlank = ( block ) => {
	if ( block.innerBlocks?.length ) {
		return block.innerBlocks.every( isBlank );
	}
	if ( block.name === 'core/image' ) {
		return ! block.attributes.url;
	}
	if ( block.name === 'core/paragraph' || block.name === 'core/heading' ) {
		return ! String( block.attributes.content ?? '' ).trim();
	}
	return false;
};

const isEmptySlide = ( slide ) =>
	! hasBackground( slide ) && ( slide.innerBlocks ?? [] ).every( isBlank );

const hasText = ( value ) => !! String( value ?? '' ).trim();

// What Slides.php names a linked slide by when it has no Link name: its first heading.
const hasHeading = ( blocks ) =>
	blocks.some(
		( block ) =>
			block.name !== 'glidepress/slider' &&
			( ( block.name === 'core/heading' && hasText( block.attributes.content ) ) ||
				block.name === 'core/post-title' ||
				hasHeading( block.innerBlocks ?? [] ) ),
	);

// Query Slides' template slide too: each post's copy would share its name.
const unnamedLinks = ( track ) =>
	track.flatMap( ( block ) => {
		if ( block.name === QUERY ) {
			return unnamedLinks( block.innerBlocks ?? [] );
		}
		const { linkUrl, linkLabel } = block.attributes;
		return block.name === SLIDE &&
			hasText( linkUrl ) &&
			! hasText( linkLabel ) &&
			! hasHeading( block.innerBlocks ?? [] )
			? [ block ]
			: [];
	} );

/**
 * How screen readers name a slider; save.js stands in "Slider" for no name.
 *
 * @param {?string} name The ariaLabel attribute.
 * @return {string} The name, compared without case.
 */
export const spokenName = ( name ) => ( String( name ?? '' ).trim() || 'Slider' ).toLowerCase();

const countWords = ( value ) =>
	String( value ?? '' )
		.replace( /<[^>]*>/g, ' ' )
		.split( /\s+/ )
		.filter( Boolean ).length;

// A nested slider's text has its own slider's timing to answer to.
const wordsIn = ( blocks ) =>
	blocks.reduce(
		( total, block ) =>
			block.name === 'glidepress/slider'
				? total
				: total +
					countWords( block.attributes?.content ) +
					wordsIn( block.innerBlocks ?? [] ),
		0,
	);

const imagesWithoutAlt = ( blocks ) =>
	blocks.flatMap( ( block ) => [
		...( block.name === 'core/image' &&
		block.attributes.url &&
		! String( block.attributes.alt ?? '' ).trim()
			? [ block ]
			: [] ),
		...imagesWithoutAlt( block.innerBlocks ?? [] ),
	] );

/**
 * Every problem a slider has.
 *
 * @param {Object}   attributes Slider attributes.
 * @param {Object[]} track      The slider's slides and Query Slides blocks, with inner blocks.
 * @param {?string}  [editing]  The slide being worked on, which is not called empty yet.
 * @param {string[]} [others]   The names of the page's other sliders, as spokenName() gives them.
 * @return {Check[]} Problems, most serious first.
 */
export function sliderChecks( attributes, track, editing = null, others = [] ) {
	const checks = [];
	const isTicker = sliderTypeOf( attributes ) === TICKER;
	const hasQuery = track.some( ( block ) => block.name === QUERY );
	const slides = track.filter( ( block ) => block.name === SLIDE );

	if ( ( attributes.autoplay || isTicker ) && ! attributes.autoplayShowPauseButton ) {
		checks.push( {
			id: 'pause-button',
			status: 'error',
			message: __(
				'Slides that move by themselves need a pause button, so visitors can stop them.',
				'glidepress-slider',
			),
			action: 'pause-button',
		} );
	}

	// Under three seconds most visitors cannot finish reading a slide.
	if ( attributes.autoplay && ! isTicker && attributes.autoplayDelay < FASTEST_READABLE ) {
		checks.push( {
			id: 'fast-autoplay',
			status: 'warning',
			message: __(
				'Slides change too fast to read. Give each one at least 3 seconds.',
				'glidepress-slider',
			),
			action: 'slow-autoplay',
		} );
	}

	// A slide's own time stands in for the slider's; see slide/autoplay-time.js.
	if ( attributes.autoplay && ! isTicker ) {
		const rushed = slides.filter(
			( slide ) =>
				( slide.attributes.autoplayDelay > 0
					? slide.attributes.autoplayDelay
					: attributes.autoplayDelay ) < TEXT_HEAVY_TIME &&
				wordsIn( slide.innerBlocks ?? [] ) > TEXT_HEAVY_WORDS,
		);
		if ( rushed.length ) {
			checks.push( {
				id: 'text-heavy',
				status: 'warning',
				message: sprintf(
					/* translators: %d: number of slides */
					_n(
						'%d slide has more text than visitors can read before it moves on. Give it at least 5 seconds with its Own autoplay time.',
						'%d slides have more text than visitors can read before they move on. Give each at least 5 seconds with its Own autoplay time.',
						rushed.length,
						'glidepress-slider',
					),
					rushed.length,
				),
				action: 'select',
				target: rushed[ 0 ].clientId,
			} );
		}
	}

	if ( ! hasQuery && slides.length < 2 ) {
		checks.push( {
			id: 'few-slides',
			status: 'warning',
			message: __(
				'Add another slide so there is something to move to.',
				'glidepress-slider',
			),
			action: 'add-slide',
		} );
	}

	if ( isTicker && ! hasQuery ) {
		const needed =
			Math.max(
				...TIERS.map(
					( tier ) => Number( attributes[ tierAttribute( 'slidesPerView', tier ) ] ) || 1,
				),
			) + 1;
		if ( slides.length >= 2 && slides.length < needed ) {
			checks.push( {
				id: 'ticker-short',
				status: 'warning',
				message: sprintf(
					/* translators: %d: number of slides a ticker needs */
					__(
						'A ticker needs more slides than fit on screen at once. Add slides until there are at least %d, or show fewer at a time.',
						'glidepress-slider',
					),
					needed,
				),
				action: 'add-slide',
			} );
		}
	}

	// Swiper will not loop with fewer slides than a screenful plus one step: it stops at the end.
	if ( attributes.loop && ! isTicker && ! hasQuery ) {
		const sliding = ( attributes.effect ?? 'slide' ) === 'slide';
		const needed = Math.max(
			...TIERS.map( ( tier ) => {
				const perView = sliding
					? Number( attributes[ tierAttribute( 'slidesPerView', tier ) ] ) || 1
					: 1;
				const group = Math.min(
					perView,
					Number( attributes[ tierAttribute( 'slidesPerGroup', tier ) ] ) || 1,
				);
				return perView + group;
			} ),
		);
		if ( slides.length >= 2 && slides.length < needed ) {
			checks.push( {
				id: 'loop-short',
				status: 'warning',
				message: sprintf(
					/* translators: %d: number of slides looping needs */
					__(
						'Looping needs at least %d slides at this many on screen, so the slides stop at the end instead. Add slides, or show fewer at a time.',
						'glidepress-slider',
					),
					needed,
				),
				action: 'add-slide',
			} );
		}
	}

	const empty = slides.filter(
		( slide ) => slide.clientId !== editing && isEmptySlide( slide ),
	);
	if ( empty.length && slides.length > 0 ) {
		checks.push( {
			id: 'empty-slide',
			status: 'warning',
			message: sprintf(
				/* translators: %d: number of empty slides */
				_n(
					'%d slide is empty.',
					'%d slides are empty.',
					empty.length,
					'glidepress-slider',
				),
				empty.length,
			),
			action: 'select',
			target: empty[ 0 ].clientId,
		} );
	}

	const missingAlt = imagesWithoutAlt( track );
	if ( missingAlt.length ) {
		checks.push( {
			id: 'image-alt',
			status: 'warning',
			message: sprintf(
				/* translators: %d: number of images */
				_n(
					'%d image has no alternative text for screen readers.',
					'%d images have no alternative text for screen readers.',
					missingAlt.length,
					'glidepress-slider',
				),
				missingAlt.length,
			),
			action: 'select',
			target: missingAlt[ 0 ].clientId,
		} );
	}

	const unnamed = unnamedLinks( track );
	if ( unnamed.length ) {
		checks.push( {
			id: 'link-name',
			status: 'warning',
			message: sprintf(
				/* translators: %d: number of slides */
				_n(
					'%d linked slide has no name, so screen readers only say “Open slide”. Give it a Link name or a heading.',
					'%d linked slides have no name, so screen readers only say “Open slide”. Give each a Link name or a heading.',
					unnamed.length,
					'glidepress-slider',
				),
				unnamed.length,
			),
			action: 'select',
			target: unnamed[ 0 ].clientId,
		} );
	}

	// Landmark-like regions sharing a name cannot be told apart in a screen reader's list.
	if ( others.includes( spokenName( attributes.ariaLabel ) ) ) {
		checks.push( {
			id: 'duplicate-name',
			status: 'warning',
			message: __(
				'Another slider on this page has the same name for screen readers. Give each one its own in More settings, such as “Customer stories”.',
				'glidepress-slider',
			),
		} );
	}

	return checks;
}
