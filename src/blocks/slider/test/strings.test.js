/**
 * Unit tests for the runtime's string lookup.
 *
 * PHP prints the translated strings inline ahead of view.js; when that data is
 * missing — the editor preview without it, a cached page from before the
 * change — the labels must still come out, in English, rather than undefined.
 */

import { text } from '../strings';

afterEach( () => {
	delete window.glidepressSliderStrings;
} );

describe( 'text', () => {
	it( 'falls back to English without supplied strings', () => {
		expect( text( 'pause' ) ).toBe( 'Pause slideshow' );
	} );

	it( 'uses the string PHP supplied', () => {
		window.glidepressSliderStrings = { pause: 'Diaporama en pause' };

		expect( text( 'pause' ) ).toBe( 'Diaporama en pause' );
		// One missing key does not take the others down with it.
		expect( text( 'play' ) ).toBe( 'Play slideshow' );
	} );

	it( 'ignores a supplied value that is not a string', () => {
		window.glidepressSliderStrings = { next: { toString: () => 'x' } };

		expect( text( 'next' ) ).toBe( 'Next slide' );
	} );

	it( 'fills the placeholder in both the fallback and a translation', () => {
		expect( text( 'goTo', 3 ) ).toBe( 'Go to slide 3' );

		window.glidepressSliderStrings = { goTo: 'Aller à la diapositive %s' };
		expect( text( 'goTo', '{{index}}' ) ).toBe(
			'Aller à la diapositive {{index}}',
		);
	} );
} );
