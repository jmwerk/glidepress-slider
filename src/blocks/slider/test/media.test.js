/**
 * Slide media against a plain object standing in for Swiper. jsdom plays
 * nothing, so each media element gets a `paused` flag and play/pause spies.
 */

import {
	embedPlayer,
	isDecorative,
	playEmbed,
	setupMediaPausing,
	watchMediaPlayback,
} from '../media';

function fakeSwiper( slides, { perView = 1 } = {} ) {
	const handlers = {};

	return {
		slides,
		activeIndex: 0,
		slidesPerViewDynamic: () => perView,
		on( event, fn ) {
			( handlers[ event ] ??= [] ).push( fn );
		},
		emit( event ) {
			( handlers[ event ] ?? [] ).forEach( ( fn ) => fn() );
		},
		goTo( index ) {
			this.activeIndex = index;
			this.emit( 'slideChange' );
		},
	};
}

/**
 * Give a media element the playback surface jsdom leaves out.
 *
 * @param {HTMLMediaElement} el
 * @param {Object}           [options]
 * @param {boolean}          [options.paused] Starting state.
 * @return {HTMLMediaElement} The same element.
 */
function playable( el, { paused = true } = {} ) {
	Object.defineProperty( el, 'paused', { value: paused, writable: true } );
	el.pause = jest.fn( () => {
		el.paused = true;
	} );
	el.play = jest.fn( () => {
		el.paused = false;
		return Promise.resolve();
	} );
	return el;
}

function build( slidesHtml ) {
	document.body.innerHTML = `<div class="glidepress-slider"><div class="swiper"><div class="swiper-wrapper">${ slidesHtml
		.map( ( html ) => `<div class="swiper-slide">${ html }</div>` )
		.join( '' ) }</div></div></div>`;
	const sliderEl = document.querySelector( '.glidepress-slider' );
	const slides = [ ...sliderEl.querySelectorAll( '.swiper-slide' ) ];
	document
		.querySelectorAll( 'video, audio' )
		.forEach( ( el ) => playable( el, { paused: false } ) );

	return { sliderEl, slides };
}

describe( 'embedPlayer', () => {
	const frame = ( src ) => {
		const iframe = document.createElement( 'iframe' );
		iframe.setAttribute( 'src', src );
		return iframe;
	};

	it.each( [
		[ 'https://www.youtube.com/embed/a', 'youtube', 'https://www.youtube.com' ],
		[ 'https://www.youtube-nocookie.com/embed/a', 'youtube', 'https://www.youtube-nocookie.com' ],
		[ 'https://player.vimeo.com/video/1', 'vimeo', 'https://player.vimeo.com' ],
	] )( 'recognises %s', ( src, player, origin ) => {
		expect( embedPlayer( frame( src ) ) ).toEqual( { player, origin } );
	} );

	it( 'ignores other hosts, including look-alikes', () => {
		expect( embedPlayer( frame( 'https://example.com/embed' ) ) ).toBeNull();
		expect( embedPlayer( frame( 'https://notyoutube.com/embed' ) ) ).toBeNull();
	} );
} );

describe( 'isDecorative', () => {
	it( 'is muted autoplaying video only', () => {
		const video = document.createElement( 'video' );
		video.autoplay = true;
		video.muted = true;
		expect( isDecorative( video ) ).toBe( true );

		video.muted = false;
		expect( isDecorative( video ) ).toBe( false );
	} );
} );

describe( 'setupMediaPausing', () => {
	it( 'pauses media in slides that are not on screen', () => {
		const { sliderEl, slides } = build( [
			'<video></video>',
			'<video></video>',
			'<audio></audio>',
		] );
		const [ first, second, third ] = sliderEl.querySelectorAll( 'video, audio' );

		setupMediaPausing( fakeSwiper( slides ), sliderEl );

		expect( first.pause ).not.toHaveBeenCalled();
		expect( second.pause ).toHaveBeenCalled();
		expect( third.pause ).toHaveBeenCalled();
	} );

	it( 'counts every slide that fits on screen as visible', () => {
		const { sliderEl, slides } = build( [
			'<video></video>',
			'<video></video>',
			'<video></video>',
		] );
		const videos = sliderEl.querySelectorAll( 'video' );

		setupMediaPausing( fakeSwiper( slides, { perView: 2 } ), sliderEl );

		expect( videos[ 1 ].pause ).not.toHaveBeenCalled();
		expect( videos[ 2 ].pause ).toHaveBeenCalled();
	} );

	it( 'resumes decorative video it parked, but not video the visitor paused', () => {
		const { sliderEl, slides } = build( [
			'<p>Start</p>',
			'<video autoplay muted></video>',
			'<video></video>',
		] );
		const [ background, watched ] = sliderEl.querySelectorAll( 'video' );
		background.autoplay = true;
		background.muted = true;
		const swiper = fakeSwiper( slides );

		setupMediaPausing( swiper, sliderEl );
		expect( background.pause ).toHaveBeenCalled();

		swiper.goTo( 1 );
		expect( background.play ).toHaveBeenCalled();

		swiper.goTo( 2 );
		expect( watched.play ).not.toHaveBeenCalled();
	} );

	it( 'sends embeds the pause command, addressed to their own origin', () => {
		const { sliderEl, slides } = build( [
			'<p>Start</p>',
			'<iframe src="https://www.youtube.com/embed/a?enablejsapi=1"></iframe>',
			'<iframe src="https://player.vimeo.com/video/1"></iframe>',
		] );
		const [ youtube, vimeo ] = sliderEl.querySelectorAll( 'iframe' );
		const spies = [ youtube, vimeo ].map( ( frame ) =>
			jest.spyOn( frame.contentWindow, 'postMessage' ).mockImplementation( () => {} ),
		);

		setupMediaPausing( fakeSwiper( slides ), sliderEl );

		expect( spies[ 0 ] ).toHaveBeenCalledWith(
			JSON.stringify( { event: 'command', func: 'pauseVideo', args: [] } ),
			'https://www.youtube.com',
		);
		expect( spies[ 1 ] ).toHaveBeenCalledWith(
			JSON.stringify( { method: 'pause' } ),
			'https://player.vimeo.com',
		);
	} );

	it( 'leaves a nested slider’s media to that slider', () => {
		const { sliderEl, slides } = build( [
			'<p>Start</p>',
			'<div class="glidepress-slider"><video></video></div>',
		] );
		const inner = sliderEl.querySelector( 'video' );

		setupMediaPausing( fakeSwiper( slides ), sliderEl );

		expect( inner.pause ).not.toHaveBeenCalled();
	} );
} );

describe( 'watchMediaPlayback', () => {
	it( 'counts a video already playing when it starts, as after a rebuild', () => {
		const { sliderEl, slides } = build( [ '<video></video>' ] );
		const video = playable( sliderEl.querySelector( 'video' ), { paused: false } );
		const onChange = jest.fn();

		watchMediaPlayback( fakeSwiper( slides ), sliderEl, onChange );
		expect( onChange ).toHaveBeenLastCalledWith( true );

		video.dispatchEvent( new window.Event( 'pause' ) );
		expect( onChange ).toHaveBeenLastCalledWith( false );
	} );

	it( 'reports a visitor’s video playing, then stopping', () => {
		const { sliderEl, slides } = build( [ '<video></video>' ] );
		const video = sliderEl.querySelector( 'video' );
		const onChange = jest.fn();

		watchMediaPlayback( fakeSwiper( slides ), sliderEl, onChange );

		video.dispatchEvent( new window.Event( 'play' ) );
		expect( onChange ).toHaveBeenLastCalledWith( true );

		video.dispatchEvent( new window.Event( 'ended' ) );
		expect( onChange ).toHaveBeenLastCalledWith( false );
		expect( onChange ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'ignores decorative video', () => {
		const { sliderEl, slides } = build( [ '<video></video>' ] );
		const video = sliderEl.querySelector( 'video' );
		video.autoplay = true;
		video.muted = true;
		const onChange = jest.fn();

		watchMediaPlayback( fakeSwiper( slides ), sliderEl, onChange );
		video.dispatchEvent( new window.Event( 'play' ) );

		expect( onChange ).not.toHaveBeenCalled();
	} );

	it( 'treats clicking into an embed as playing it until its slide leaves', () => {
		jest.useFakeTimers();
		const { sliderEl, slides } = build( [
			'<iframe src="https://player.vimeo.com/video/1"></iframe>',
			'<p>Next</p>',
		] );
		const swiper = fakeSwiper( slides );
		const onChange = jest.fn();
		watchMediaPlayback( swiper, sliderEl, onChange );

		const iframe = sliderEl.querySelector( 'iframe' );
		jest.spyOn( document, 'activeElement', 'get' ).mockReturnValue( iframe );
		window.dispatchEvent( new window.Event( 'blur' ) );
		jest.runAllTimers();
		expect( onChange ).toHaveBeenLastCalledWith( true );

		swiper.goTo( 1 );
		expect( onChange ).toHaveBeenLastCalledWith( false );

		jest.useRealTimers();
		jest.restoreAllMocks();
	} );
} );

describe( 'playEmbed', () => {
	const poster = ( iframe ) => {
		document.body.innerHTML = `<div class="swiper-slide"><button type="button" class="glidepress-embed"></button><noscript>${ iframe }</noscript></div>`;
		return document.querySelector( '.glidepress-embed' );
	};

	it( 'builds the kept player in place of its poster, playing', () => {
		const button = poster(
			'<iframe title="Clip" src="https://www.youtube.com/embed/abcdefghijk?feature=oembed&amp;enablejsapi=1" allow="autoplay"></iframe>',
		);

		const live = playEmbed( button );

		expect( document.querySelector( '.glidepress-embed, noscript' ) ).toBeNull();
		expect( live.isConnected ).toBe( true );
		expect( live.getAttribute( 'title' ) ).toBe( 'Clip' );
		expect( new URL( live.src ).searchParams.get( 'autoplay' ) ).toBe( '1' );
		expect( new URL( live.src ).searchParams.get( 'enablejsapi' ) ).toBe( '1' );
		expect( document.activeElement ).toBe( live );
	} );

	it( 'refuses a frame that is no known player', () => {
		const button = poster( '<iframe src="https://example.org/evil"></iframe>' );

		expect( playEmbed( button ) ).toBeNull();
		expect( button.isConnected ).toBe( true );
	} );

	it( 'does nothing without the kept frame', () => {
		document.body.innerHTML = '<button class="glidepress-embed"></button>';

		expect( playEmbed( document.querySelector( 'button' ) ) ).toBeNull();
	} );
} );
