/**
 * The preview's fidelity claim rests on two things it does not compute itself:
 * that the document it builds carries the real frontend stylesheets, in the
 * order the frontend loads them, and that the block's markup goes through
 * untouched. Those are what these assert.
 *
 * The runtime and the height tracking are not covered here on purpose. Both
 * need a frame that has loaded and laid something out, and jsdom lays nothing
 * out — the same reason the peek and overflow helpers are tested through plain
 * objects rather than real elements. `test/e2e/editor-preview.spec.js` is where
 * a real Swiper in a real frame is asserted on.
 */

import { buildPreviewDocument, keepNavigationInPlace } from '../preview';

const ASSETS = {
	styles: [
		{ href: 'https://example.test/wp-content/themes/twenty/style.css' },
		{ css: 'body{--wp--preset--color--base:#fff}' },
		{ href: 'https://example.test/plugins/gp/build/slider/style-index.css' },
		{ href: 'https://example.test/plugins/gp/build/slide/style-index.css' },
	],
	view: 'https://example.test/plugins/gp/build/slider/view.js',
	baseUrl: 'https://example.test/',
	isRtl: false,
	lang: 'en-US',
};

const MARKUP =
	'<!-- wp:glidepress/slider -->' +
	'<div class="wp-block-glidepress-slider glidepress-slider" ' +
	'data-swiper-config=\'{"effect":"slide","loop":true}\'></div>' +
	'<!-- /wp:glidepress/slider -->';

describe( 'buildPreviewDocument', () => {
	it( 'passes the serialised block through byte for byte', () => {
		// The whole point of the feature: what renders is the saved markup,
		// not a reconstruction of it. Any escaping or rewriting here would
		// mean the preview was showing something the visitor never gets --
		// the config attribute is single-quoted JSON, which is exactly the
		// kind of thing a careless template would mangle.
		expect( buildPreviewDocument( MARKUP, ASSETS ) ).toContain( MARKUP );
	} );

	it( 'loads the frontend stylesheets in cascade order', () => {
		const doc = buildPreviewDocument( MARKUP, ASSETS );

		const order = [
			'themes/twenty/style.css',
			'--wp--preset--color--base',
			'build/slider/style-index.css',
			'build/slide/style-index.css',
		].map( ( needle ) => doc.indexOf( needle ) );

		expect( order ).not.toContain( -1 );
		expect( order ).toEqual( [ ...order ].sort( ( a, b ) => a - b ) );
	} );

	it( 'renders href assets as links and css assets inline', () => {
		const doc = buildPreviewDocument( MARKUP, ASSETS );

		expect( doc ).toContain(
			'<link rel="stylesheet" href="https://example.test/plugins/gp/build/slider/style-index.css">',
		);
		expect( doc ).toContain(
			'<style>body{--wp--preset--color--base:#fff}</style>',
		);
	} );

	it( 'leaves the runtime out of the document source', () => {
		// It is appended after load instead, once the translated strings have
		// been set on the frame. A <script src> written in here would evaluate
		// before that could happen and label everything in English.
		expect( buildPreviewDocument( MARKUP, ASSETS ) ).not.toContain(
			ASSETS.view,
		);
	} );

	it( 'carries the site direction and language onto the frame root', () => {
		expect( buildPreviewDocument( MARKUP, ASSETS ) ).toContain(
			'<html lang="en-US" dir="ltr"',
		);

		// The RTL stylesheet is chosen in PHP, but the direction the sheet
		// keys off has to be on the element for it to apply at all.
		expect(
			buildPreviewDocument( MARKUP, { ...ASSETS, isRtl: true } ),
		).toContain( 'dir="rtl"' );
	} );

	it( 'marks the root so the built document is distinguishable', () => {
		// `startWhenReady()` uses this to tell the built document apart from
		// the `about:blank` a frame holds before its source loads -- both are
		// "complete", and starting the runtime against the wrong one leaves
		// the preview empty at its placeholder height.
		expect( buildPreviewDocument( MARKUP, ASSETS ) ).toContain(
			'data-glidepress-preview',
		);
	} );

	it( 'bases relative URLs on the site, not the admin screen', () => {
		expect( buildPreviewDocument( MARKUP, ASSETS ) ).toContain(
			'<base href="https://example.test/">',
		);
	} );

	it( 'builds a usable document when no assets are published at all', () => {
		// The source-checkout case: `Plugin::enqueue_preview_data()` publishes
		// empty URLs when build/ is missing, and this must still produce a
		// document rather than interpolating "undefined" into the markup.
		const doc = buildPreviewDocument( MARKUP, {} );

		expect( doc ).toContain( MARKUP );
		expect( doc ).not.toContain( 'undefined' );
		expect( doc ).not.toContain( '<base' );
	} );
} );

describe( 'keepNavigationInPlace', () => {
	const click = ( element ) => {
		const event = new window.MouseEvent( 'click', {
			bubbles: true,
			cancelable: true,
		} );
		element.dispatchEvent( event );
		return event;
	};

	it( 'stops links, including clicks on what is inside them', () => {
		const doc = document.implementation.createHTMLDocument( '' );
		doc.body.innerHTML =
			'<a class="wp-block-button__link" href="/shop"><span>Shop</span></a>';
		keepNavigationInPlace( doc );

		expect( click( doc.querySelector( 'a' ) ).defaultPrevented ).toBe( true );
		expect( click( doc.querySelector( 'span' ) ).defaultPrevented ).toBe(
			true,
		);
	} );

	it( 'leaves the slider controls alone', () => {
		const doc = document.implementation.createHTMLDocument( '' );
		doc.body.innerHTML =
			'<button type="button" class="glidepress-slider__next">Next</button>';
		const onClick = jest.fn();
		doc.querySelector( 'button' ).addEventListener( 'click', onClick );
		keepNavigationInPlace( doc );

		expect( click( doc.querySelector( 'button' ) ).defaultPrevented ).toBe(
			false,
		);
		expect( onClick ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'stops forms from submitting', () => {
		const doc = document.implementation.createHTMLDocument( '' );
		doc.body.innerHTML = '<form action="/search"><input name="s"></form>';
		keepNavigationInPlace( doc );
		const event = new window.Event( 'submit', {
			bubbles: true,
			cancelable: true,
		} );
		doc.querySelector( 'form' ).dispatchEvent( event );

		expect( event.defaultPrevented ).toBe( true );
	} );
} );
