/**
 * Keep a looping slider's peek gutters fed on a wide screen.
 *
 * The gutters break out to the screen edges, but Swiper's loop only keeps
 * `loopAdditionalSlides` slides wrapped ahead of each side of its viewport, and
 * the run may not even span the screen: five 685px slides fall short of 3840px.
 * Gutters wider than that show slides arriving and leaving in plain sight, with
 * holes between them. So the buffer is raised to cover a whole gutter and, where
 * the run is too short to carry it, the slides are repeated.
 *
 * A copy shares its original's `data-swiper-slide-index`, so everything that
 * counts by Swiper's real index — pagination, slide labels, thumbnails, slide
 * links — still sees only the real slides. What reads the raw slide count or the
 * first slide with an index is corrected here.
 *
 * Loaded through features.js for a slider that loops with peek on.
 */

// Core's image lightbox opens from the image and its expand button.
const LIGHTBOX = '[data-wp-on--click="actions.showLightbox"]';

/**
 * What a run must hold to keep gutters this wide fed.
 *
 * @param {Object} options
 * @param {number} options.side    Widest gutter, in px.
 * @param {number} options.width   The viewport Swiper sizes slides against, in px.
 * @param {number} options.space   Gap between slides, in px.
 * @param {number} options.perView Most slides per view at any breakpoint.
 * @param {number} options.group   Most slides per group at any breakpoint.
 * @param {number} options.slides  Slides in the run.
 * @return {{buffer: number, copies: number}} Slots each side, in whole groups, and
 *   how many times over the run must appear (1 for as it is).
 */
export function trackNeeds( { side, width, space, perView, group, slides } ) {
	const slots = Math.ceil( ( side * perView ) / ( width + space ) );
	const buffer = Math.ceil( slots / group ) * group;
	// Swiper keeps `group + buffer` either side; a forward wrap leaves the run less
	// twice that behind the active slide, which must still cover the gutter plus
	// the group leaving it. The view sits on top.
	const least = Math.ceil( perView ) + ( 3 * ( buffer + group ) ) + 1;

	return { buffer, copies: Math.ceil( least / slides ) };
}

/**
 * Raise the buffer and repeat the slides as far as the screen needs.
 *
 * Sized for the widest the window can get, not its width now, so maximising it
 * later never brings the holes back. Copies are removed when Swiper is destroyed.
 *
 * @param {import('swiper').Swiper} swiper
 * @param {Object}                  [options]
 * @param {boolean}                 [options.hide] Hide the copies from assistive tech, for a
 *                                                 marquee: nothing dims its out-of-view slides.
 */
export function fillTrack( swiper, { hide = false } = {} ) {
	const { params, el } = swiper;
	if ( ! params.loop || ! swiper.width ) {
		return;
	}

	// Plain loops and forEach: spread and for…of would compile to iterator helpers.
	const sets = Object.values( params.breakpoints ?? {} ).concat( params );
	let perView = 0;
	let group = 1;
	sets.forEach( ( set ) => {
		perView = Math.max( perView, set.slidesPerView );
		group = Math.max( group, set.slidesPerGroup || 1 );
	} );
	// 'auto' sizes slides from their content, so there is no slot width to count in.
	if ( ! Number.isFinite( perView ) ) {
		return;
	}

	const view = el.ownerDocument.defaultView;
	const style = view.getComputedStyle( el );
	const count = swiper.slides.length;
	const { buffer, copies } = trackNeeds( {
		side:
			Math.max( parseFloat( style.paddingLeft ) || 0, parseFloat( style.paddingRight ) || 0 ) +
			Math.max( 0, view.screen.width - el.ownerDocument.documentElement.clientWidth ),
		width: swiper.width,
		space: Number( params.spaceBetween ) || 0,
		perView,
		group,
		slides: count,
	} );

	if ( buffer <= ( params.loopAdditionalSlides ?? 0 ) ) {
		return;
	}

	sets.forEach( ( set ) => {
		set.loopAdditionalSlides = buffer;
	} );

	if ( copies > 1 ) {
		repeat( swiper, count, copies, hide );
	}

	swiper.update();
	// Swiper only wraps ahead of a forward move, so the gutter behind starts with
	// whatever the first build left there; wrap both ways once to fill it.
	swiper.loopFix();
}

/**
 * @param {import('swiper').Swiper} swiper
 * @param {number}                  count  Real slides.
 * @param {number}                  copies Times over the run must appear.
 * @param {boolean}                 hide   Hide the copies from assistive tech.
 */
function repeat( swiper, count, copies, hide ) {
	const { params } = swiper;
	const loopDestroy = swiper.loopDestroy.bind( swiper );
	const loopCreate = swiper.loopCreate.bind( swiper );
	const indexOf = swiper.getSlideIndexByData.bind( swiper );
	const added = [];
	// Each slide's place in the whole repeated run, original order.
	const places = new Map();
	const number = ( unique ) =>
		swiper.slides.forEach( ( slide ) => {
			const place = places.get( slide );
			slide.setAttribute(
				'data-swiper-slide-index',
				unique ? place : place % count,
			);
		} );

	const opening = swiper.realIndex;
	const active = swiper.slides[ swiper.activeIndex ];
	loopDestroy();
	const originals = swiper.slides.slice( 0, count );
	swiper.slides.forEach( ( slide, i ) => places.set( slide, i ) );
	for ( let copy = 1; copy < copies; copy++ ) {
		for ( let i = 0; i < count; i++ ) {
			const clone = swiper.slides[ i ].cloneNode( true );
			clone.removeAttribute( 'id' );
			clone.querySelectorAll( '[id]' ).forEach( ( node ) => node.removeAttribute( 'id' ) );
			if ( hide ) {
				clone.setAttribute( 'aria-hidden', 'true' );
				clone
					.querySelectorAll( 'a, button, input, select, textarea, iframe, [tabindex]' )
					.forEach( ( node ) => node.setAttribute( 'tabindex', '-1' ) );
			}
			places.set( clone, ( copy * count ) + i );
			swiper.slidesEl.append( clone );
			added.push( clone );
		}
	}

	// Swiper re-loops on a breakpoint change. Its own numbering is unique, and
	// restoring the order needs it to be, so that is what it sees going in.
	swiper.loopDestroy = () => {
		number( true );
		loopDestroy();
	};
	swiper.loopCreate = ( realIndex, initial ) => {
		loopCreate( realIndex, initial );
		number( false );
		swiper.updateActiveIndex();
		swiper.emit( 'slidesLengthChange' );
	};

	// Swiper goes to the first slide holding an index; the nearest one moves least.
	swiper.getSlideIndexByData = ( index ) => {
		let best = indexOf( index );
		swiper.slides.forEach( ( slide, i ) => {
			if (
				Number( slide.getAttribute( 'data-swiper-slide-index' ) ) === index &&
				Math.abs( i - swiper.activeIndex ) < Math.abs( best - swiper.activeIndex )
			) {
				best = i;
			}
		} );
		return best;
	};

	// Pagination counts the slides themselves.
	const groups = () => Math.ceil( count / ( params.slidesPerGroup || 1 ) );
	if ( params.pagination ) {
		params.pagination.formatFractionTotal = groups;
	}
	swiper.on( 'paginationUpdate', ( _swiper, paginationEl ) => {
		swiper.pagination.bullets?.slice( groups() ).forEach( ( bullet ) => bullet.remove() );
		const fill = paginationEl?.querySelector( '.swiper-pagination-progressbar-fill' );
		if ( fill ) {
			const current = Math.floor( swiper.realIndex / ( params.slidesPerGroup || 1 ) );
			fill.style.transform = `translate3d(0,0,0) scaleX(${ ( current + 1 ) / groups() }) scaleY(1)`;
		}
	} );
	if ( params.a11y?.slideLabelMessage ) {
		params.a11y.slideLabelMessage = params.a11y.slideLabelMessage.replace(
			'{{slidesLength}}',
			count,
		);
	}

	// The Interactivity API hydrated the originals only, so a copy's lightbox
	// trigger is inert: a click on one opens its original's instead.
	const forward = ( event ) => {
		const trigger = event.target.closest?.( LIGHTBOX );
		let slide = trigger?.closest( '.swiper-slide' );
		while ( slide && ! places.has( slide ) ) {
			slide = slide.parentElement?.closest( '.swiper-slide' );
		}
		if ( ! added.includes( slide ) ) {
			return;
		}
		const original = originals[ places.get( slide ) % count ];
		const twin = original.querySelectorAll( LIGHTBOX )[
			Array.prototype.indexOf.call( slide.querySelectorAll( LIGHTBOX ), trigger )
		];
		if ( twin ) {
			event.preventDefault();
			event.stopPropagation();
			twin.click();
		}
	};
	swiper.slidesEl.addEventListener( 'click', forward, true );

	swiper.on( 'destroy', () => {
		swiper.slidesEl?.removeEventListener( 'click', forward, true );
		added.forEach( ( clone ) => clone.remove() );
	} );
	swiper.recalcSlides();
	swiper.loopCreate( opening );
	// The rebuild reorders the slides without moving the track: go back to the
	// slide that was active, silently, so the slider still opens where it did.
	swiper.updateSlides();
	swiper.slideTo( swiper.slides.indexOf( active ), 0, false );
}
