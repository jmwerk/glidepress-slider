/**
 * Media inside slides: stop what the visitor can no longer see, and report when
 * something is playing so autoplay can hold still for it.
 *
 * Three kinds of media, treated differently:
 * - `<video>`/`<audio>` the visitor plays: paused when their slide leaves, and
 *   reported as playing from their own play/pause events.
 * - Decorative video (muted and autoplaying, as a Cover background is): paused
 *   off screen to spare the CPU, resumed when its slide returns, never reported.
 * - YouTube and Vimeo embeds: paused through each player's postMessage API. A
 *   cross-origin frame reports nothing, so clicking into one counts as playing
 *   it until its slide leaves. Each arrives as a poster button (Render.php),
 *   swapped for its player by playEmbed() when pressed.
 */

const MEDIA = 'video, audio, iframe';

/**
 * @param {Element}     el
 * @param {HTMLElement} sliderEl
 * @return {boolean} Whether `el` belongs to this slider rather than a nested one.
 */
const isOwn = ( el, sliderEl ) =>
	el.closest( '.glidepress-slider' ) === sliderEl;

/**
 * @param {Element} el
 * @return {boolean} Whether it is background video rather than something to watch.
 */
export const isDecorative = ( el ) =>
	el.tagName === 'VIDEO' && el.autoplay && el.muted;

/**
 * The player an embed belongs to, and the origin to address it on.
 *
 * @param {HTMLIFrameElement} iframe
 * @return {{player: 'youtube'|'vimeo', origin: string}|null} Null for anything else.
 */
export function embedPlayer( iframe ) {
	let url;
	try {
		url = new URL( iframe.getAttribute( 'src' ) ?? '', window.location.href );
	} catch {
		return null;
	}

	if ( /(^|\.)youtube(-nocookie)?\.com$/.test( url.hostname ) ) {
		return { player: 'youtube', origin: url.origin };
	}
	if ( /(^|\.)vimeo\.com$/.test( url.hostname ) ) {
		return { player: 'vimeo', origin: url.origin };
	}

	return null;
}

/**
 * Swap a poster button (see Render.php) for the player it stands in for.
 *
 * The frame is kept in the `<noscript>` after the button, where a scripting
 * browser holds it as text. It is rebuilt only if it is a player this file
 * knows, and asked to start at once: the click was the visitor pressing play.
 * Focus goes into it, which is also how watchMediaPlayback() learns it plays.
 *
 * @param {HTMLElement} button The `.glidepress-embed` button.
 * @return {HTMLIFrameElement|null} The live player, or null if there was none to build.
 */
export function playEmbed( button ) {
	const source = button.nextElementSibling;

	if ( source?.tagName !== 'NOSCRIPT' ) {
		return null;
	}

	const iframe = new window.DOMParser()
		.parseFromString( source.innerHTML, 'text/html' )
		.querySelector( 'iframe' );

	if ( ! iframe || ! embedPlayer( iframe ) ) {
		return null;
	}

	const url = new URL( iframe.getAttribute( 'src' ), window.location.href );
	url.searchParams.set( 'autoplay', '1' );
	iframe.setAttribute( 'src', url.href );

	const live = button.ownerDocument.importNode( iframe, true );
	source.remove();
	button.replaceWith( live );
	live.focus();

	return live;
}

/**
 * Pause one piece of media, whatever kind it is.
 *
 * @param {Element} el
 */
export function pauseMedia( el ) {
	if ( el.tagName !== 'IFRAME' ) {
		if ( ! el.paused ) {
			el.pause();
		}
		return;
	}

	const embed = embedPlayer( el );
	const message = {
		youtube: { event: 'command', func: 'pauseVideo', args: [] },
		vimeo: { method: 'pause' },
	}[ embed?.player ];

	if ( message ) {
		el.contentWindow?.postMessage( JSON.stringify( message ), embed.origin );
	}
}

/**
 * The slides currently on screen: the active one and as many after it as fit.
 * A peeked neighbour is not counted; only a sliver of it shows.
 *
 * @param {import('swiper').Swiper} swiper
 * @return {Set<HTMLElement>} The visible slides.
 */
function visibleSlides( swiper ) {
	const perView = Math.max(
		1,
		Math.ceil( swiper.slidesPerViewDynamic?.() ?? 1 ),
	);

	return new Set(
		[ ...swiper.slides ].slice(
			swiper.activeIndex,
			swiper.activeIndex + perView,
		),
	);
}

/**
 * Pause media in the slides that have left, and resume decorative video in the
 * ones that have arrived. Runs for every slider, autoplaying or not.
 *
 * @param {import('swiper').Swiper} swiper
 * @param {HTMLElement}             sliderEl
 */
export function setupMediaPausing( swiper, sliderEl ) {
	// Only what this code paused gets resumed: a visitor's own pause stands.
	const parked = new WeakSet();

	const update = () => {
		const visible = visibleSlides( swiper );

		for ( const slide of swiper.slides ) {
			for ( const el of slide.querySelectorAll( MEDIA ) ) {
				if ( ! isOwn( el, sliderEl ) ) {
					continue;
				}

				if ( ! visible.has( slide ) ) {
					if ( isDecorative( el ) && ! el.paused ) {
						parked.add( el );
					}
					pauseMedia( el );
				} else if ( parked.has( el ) ) {
					parked.delete( el );
					// Rejects when the browser refuses autoplay; nothing to do then.
					el.play()?.catch?.( () => {} );
				}
			}
		}
	};

	update();
	// Swiper drops its own listeners on destroy; only the DOM ones need removing.
	swiper.on( 'slideChange', update );
}

/**
 * Report whether the visitor has media playing in this slider.
 *
 * @param {import('swiper').Swiper}    swiper
 * @param {HTMLElement}                sliderEl
 * @param {(playing: boolean) => void} onChange Called whenever the answer flips.
 */
export function watchMediaPlayback( swiper, sliderEl, onChange ) {
	const playing = new Set();
	let reported = false;

	const report = () => {
		if ( ( playing.size > 0 ) !== reported ) {
			reported = playing.size > 0;
			onChange( reported );
		}
	};

	const counts = ( el ) =>
		typeof el?.matches === 'function' &&
		el.matches( 'video, audio' ) &&
		isOwn( el, sliderEl ) &&
		! isDecorative( el );

	// Media events do not bubble; capturing on the root still sees them.
	const onPlay = ( event ) => {
		if ( counts( event.target ) ) {
			playing.add( event.target );
			report();
		}
	};
	const onStop = ( event ) => {
		if ( playing.delete( event.target ) ) {
			report();
		}
	};

	// The only sign a cross-origin player gives: the page loses focus to it.
	const win = sliderEl.ownerDocument.defaultView;
	const onBlur = () =>
		win.setTimeout( () => {
			const active = sliderEl.ownerDocument.activeElement;
			if (
				active?.tagName === 'IFRAME' &&
				embedPlayer( active ) &&
				isOwn( active, sliderEl )
			) {
				playing.add( active );
				report();
			}
		} );

	const onSlideChange = () => {
		const visible = visibleSlides( swiper );
		for ( const el of playing ) {
			if ( ! visible.has( el.closest( '.swiper-slide' ) ) ) {
				playing.delete( el );
			}
		}
		report();
	};

	// A responsive rebuild replaces this watcher while a video may already be playing.
	for ( const el of sliderEl.querySelectorAll( 'video, audio' ) ) {
		if ( counts( el ) && ! el.paused && ! el.ended ) {
			playing.add( el );
		}
	}
	report();

	sliderEl.addEventListener( 'play', onPlay, true );
	for ( const type of [ 'pause', 'ended', 'emptied' ] ) {
		sliderEl.addEventListener( type, onStop, true );
	}
	win.addEventListener( 'blur', onBlur );
	swiper.on( 'slideChange', onSlideChange );

	swiper.on( 'destroy', () => {
		sliderEl.removeEventListener( 'play', onPlay, true );
		for ( const type of [ 'pause', 'ended', 'emptied' ] ) {
			sliderEl.removeEventListener( type, onStop, true );
		}
		win.removeEventListener( 'blur', onBlur );
	} );
}
