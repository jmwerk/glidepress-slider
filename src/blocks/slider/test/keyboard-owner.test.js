/**
 * The arrow-key handover between top-level sliders.
 */

import { assignKeyboard, keyboardOwners, shareKeyboard } from '../keyboard-owner';

function sliderEl( label, { keyboard = true } = {} ) {
	const el = document.createElement( 'div' );
	el.className = 'glidepress-slider';
	el.setAttribute( 'aria-label', label );
	el.innerHTML = '<div class="swiper"></div><button type="button">next</button>';
	const swiperEl = el.querySelector( '.swiper' );
	swiperEl.swiper = {
		params: { keyboard: { enabled: keyboard } },
		keyboard: {
			enabled: true,
			enable() {
				this.enabled = true;
			},
			disable() {
				this.enabled = false;
			},
		},
	};
	document.body.append( el );
	return el;
}

const enabled = ( el ) => el.querySelector( '.swiper' ).swiper.keyboard.enabled;

describe( 'keyboardOwners', () => {
	const a = document.createElement( 'div' );
	const b = document.createElement( 'div' );
	const inside = document.createElement( 'button' );
	b.append( inside );

	it( 'leaves every slider on while at most one is on screen', () => {
		const owners = keyboardOwners(
			[ { el: a, visibleArea: 5000 }, { el: b, visibleArea: 0 } ],
			null,
		);
		expect( owners ).toEqual( new Set( [ a, b ] ) );
	} );

	it( 'hands the keys to the one showing most when several are on screen', () => {
		expect(
			keyboardOwners( [ { el: a, visibleArea: 100 }, { el: b, visibleArea: 900 } ], null ),
		).toEqual( new Set( [ b ] ) );
	} );

	it( 'breaks a tie in document order', () => {
		expect(
			keyboardOwners( [ { el: a, visibleArea: 500 }, { el: b, visibleArea: 500 } ], null ),
		).toEqual( new Set( [ a ] ) );
	} );

	it( 'gives no slider the keys while a modal outside them has the focus', () => {
		const dialog = document.createElement( 'div' );
		dialog.setAttribute( 'aria-modal', 'true' );
		const button = document.createElement( 'button' );
		dialog.append( button );

		expect(
			keyboardOwners( [ { el: a, visibleArea: 900 }, { el: b, visibleArea: 0 } ], button ).size,
		).toBe( 0 );
	} );

	it( 'still gives the keys to a slider inside a modal', () => {
		const dialog = document.createElement( 'dialog' );
		dialog.setAttribute( 'open', '' );
		const inModal = document.createElement( 'div' );
		const button = document.createElement( 'button' );
		inModal.append( button );
		dialog.append( inModal );

		expect(
			keyboardOwners( [ { el: inModal, visibleArea: 900 }, { el: b, visibleArea: 900 } ], button ),
		).toEqual( new Set( [ inModal ] ) );
	} );

	it( 'gives the keys to the slider holding the focus, on screen or not', () => {
		expect(
			keyboardOwners( [ { el: a, visibleArea: 900 }, { el: b, visibleArea: 0 } ], inside ),
		).toEqual( new Set( [ b ] ) );
	} );

	it( 'leaves a vertical slider the arrow keys only while it has the focus', () => {
		const candidates = [
			{ el: a, visibleArea: 900, vertical: true },
			{ el: b, visibleArea: 100 },
		];

		expect( keyboardOwners( candidates, null ) ).toEqual( new Set( [ b ] ) );
		expect( keyboardOwners( [ candidates[ 0 ] ], null ).size ).toBe( 0 );
		expect( keyboardOwners( [ { el: b, visibleArea: 900, vertical: true } ], inside ) ).toEqual(
			new Set( [ b ] ),
		);
	} );
} );

describe( 'shareKeyboard', () => {
	afterEach( () => {
		document.body.innerHTML = '';
	} );

	it( 'lets only the focused slider of two answer the keys', () => {
		const first = sliderEl( 'First' );
		const second = sliderEl( 'Second' );
		const leaveFirst = shareKeyboard( first );
		const leaveSecond = shareKeyboard( second );

		second.querySelector( 'button' ).focus();

		expect( enabled( first ) ).toBe( false );
		expect( enabled( second ) ).toBe( true );

		first.querySelector( 'button' ).focus();

		expect( enabled( first ) ).toBe( true );
		expect( enabled( second ) ).toBe( false );

		leaveFirst();
		leaveSecond();
	} );

	it( 'gives the keys back to the rest when the owner leaves', () => {
		const first = sliderEl( 'First' );
		const second = sliderEl( 'Second' );
		const leaveFirst = shareKeyboard( first );
		const leaveSecond = shareKeyboard( second );
		first.querySelector( 'button' ).focus();

		first.remove();
		leaveFirst();
		document.body.focus();
		assignKeyboard();

		expect( enabled( second ) ).toBe( true );
		leaveSecond();
	} );

	it( 'keeps the outer slider off while a nested one with keys has the focus', () => {
		const outer = sliderEl( 'Outer' );
		const inner = sliderEl( 'Inner' );
		outer.querySelector( '.swiper' ).append( inner );
		const leave = shareKeyboard( outer );

		inner.querySelector( 'button' ).focus();

		expect( enabled( outer ) ).toBe( false );
		leave();
	} );
} );
