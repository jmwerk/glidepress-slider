/**
 * The settings that only make sense together, kept together. Each rule looks at
 * what an author just changed and adds whatever else that change implies, so an
 * impossible combination is never saved in the first place.
 *
 * This only ever runs on a change an author makes. Running it when a post opens
 * would rewrite content nobody touched.
 */
import { TIERS, tierAttribute } from './slider-type';

/**
 * A change, plus what it implies.
 *
 * @param {Object} change     Attributes being set.
 * @param {Object} attributes Attributes before the change.
 * @return {Object} The change with its consequences merged in.
 */
export function correct( change, attributes ) {
	const next = { ...attributes, ...change };
	const extra = {};

	// Every effect but slide shows exactly one slide at a time, and only slide can scroll
	// or peek: the other effects stack their slides in one place, so there is no edge to show.
	if ( 'effect' in change && next.effect !== 'slide' ) {
		extra.marquee = false;
		extra.overflow = false;
		TIERS.forEach( ( tier ) => {
			extra[ tierAttribute( 'slidesPerView', tier ) ] = 1;
			extra[ tierAttribute( 'slidesPerGroup', tier ) ] = 1;
		} );
	}

	// Gliding freely only means anything on a row that slides; asking for it picks the slide effect.
	if ( change.freeMode === true && next.effect !== 'slide' ) {
		extra.effect = 'slide';
	}
	if ( 'effect' in change && next.effect !== 'slide' ) {
		extra.freeMode = false;
		extra.centeredSlides = false;
		extra.vertical = false;
	}

	// Up and down is a sliding row too, and its edges have nothing beside them to peek at.
	if ( change.vertical === true ) {
		extra.overflow = false;
		extra.marquee = false;
		if ( next.effect !== 'slide' ) {
			extra.effect = 'slide';
		}
	}

	// A ticker sets its own pace and position.
	if ( change.marquee === true ) {
		extra.centeredSlides = false;
		extra.freeMode = false;
		extra.mousewheel = false;
		extra.vertical = false;
	}

	// A step bigger than a screenful jumps over slides nobody has seen.
	TIERS.forEach( ( tier ) => {
		const perView = Number( { ...next, ...extra }[ tierAttribute( 'slidesPerView', tier ) ] ) || 1;
		const group = tierAttribute( 'slidesPerGroup', tier );
		if ( Number( next[ group ] ) > perView ) {
			extra[ group ] = perView;
		}
	} );

	// Moving content needs a way to stop it (WCAG 2.2.2).
	if ( change.autoplay === true && next.autoplayShowPauseButton === false ) {
		extra.autoplayShowPauseButton = true;
	}

	return { ...change, ...extra };
}
