/**
 * Block validity tests.
 *
 * `save.js` output is the contract every published post was parsed against: if
 * it drifts by one character, existing sliders show "This block contains
 * unexpected or invalid content" and the author's only options are to lose
 * their settings or edit HTML by hand. These tests run the real save components
 * through the real parser for every configuration in the fixture corpus, so
 * that drift fails the build instead of a customer's site.
 *
 * The snapshots are the second half of the same guarantee. A round trip only
 * proves save and parse agree with *each other* — both could change together
 * and still break stored content. The snapshot pins the actual bytes, so any
 * markup change has to be looked at and accepted deliberately.
 */

import { parse, serialize } from '@wordpress/blocks';

import { buildSlider, SLIDE_ATTRIBUTES } from './support/build-blocks';
import { FIXTURES, slideBackground } from './support/fixtures';
import { registerBlocks, unregisterAllBlocks } from './support/register';

// Registered at module scope rather than in `beforeAll`: the `describe.each`
// below builds and serializes its blocks while Jest is collecting tests, which
// happens before any hook runs. Each test file gets its own module registry, so
// this stays contained to this suite.
registerBlocks();

afterAll( unregisterAllBlocks );

/**
 * Walk a parsed block tree depth-first.
 *
 * @param {Object[]} blocks
 * @return {Object[]} Every block in the tree, parents before children.
 */
function flatten( blocks ) {
	return blocks.flatMap( ( block ) => [
		block,
		...flatten( block.innerBlocks ),
	] );
}

describe.each( FIXTURES.map( ( fixture ) => [ fixture.name, fixture ] ) )(
	'%s',
	( name, fixture ) => {
		const block = buildSlider( fixture, slideBackground );
		const markup = serialize( block );
		const parsed = parse( markup );

		it( 'parses as a single valid slider', () => {
			expect( parsed ).toHaveLength( 1 );
			expect( parsed[ 0 ].name ).toBe( 'glidepress/slider' );
			expect( parsed[ 0 ].isValid ).toBe( true );
			expect( parsed[ 0 ].validationIssues ).toEqual( [] );
		} );

		it( 'has no invalid block anywhere in the tree', () => {
			const invalid = flatten( parsed )
				.filter( ( candidate ) => ! candidate.isValid )
				.map( ( candidate ) => candidate.name );

			expect( invalid ).toEqual( [] );
		} );

		it( 'round-trips its slider attributes', () => {
			// Only the attributes the fixture set are checked: the rest come
			// from block.json defaults, which are not serialized and so cannot
			// drift here.
			for ( const [ key, value ] of Object.entries(
				fixture.attributes ?? {},
			) ) {
				expect( parsed[ 0 ].attributes[ key ] ).toEqual( value );
			}
		} );

		it( 'round-trips its slide attributes', () => {
			const slides = parsed[ 0 ].innerBlocks.filter(
				( candidate ) => candidate.name === 'glidepress/slide',
			);

			expect( slides ).toHaveLength( fixture.slides.length );

			// Built as two parallel structures and compared once, rather than
			// asserting inside the loop: only the keys a fixture actually set
			// are interesting, and a conditional `expect` can pass by never
			// running.
			const expected = fixture.slides.map( ( slide ) =>
				Object.fromEntries(
					SLIDE_ATTRIBUTES.filter(
						( key ) => slide[ key ] !== undefined,
					).map( ( key ) => [ key, slide[ key ] ] ),
				),
			);

			const actual = slides.map( ( slide, index ) =>
				Object.fromEntries(
					Object.keys( expected[ index ] ).map( ( key ) => [
						key,
						slide.attributes[ key ],
					] ),
				),
			);

			expect( actual ).toEqual( expected );
		} );

		it( 're-serializes to identical markup', () => {
			// Parsing and re-saving an untouched block is what the editor does
			// the moment an author opens and saves the post. It has to be a
			// no-op, or simply opening a page would rewrite its content.
			expect( serialize( parsed ) ).toBe( markup );
		} );

		it( 'matches its saved markup', () => {
			expect( markup ).toMatchSnapshot();
		} );
	},
);

describe( 'swiper config attribute', () => {
	/**
	 * @param {Object} candidate A fixture.
	 * @return {Object} The parsed contents of data-swiper-config.
	 */
	function configOf( candidate ) {
		const markup = serialize( buildSlider( candidate, slideBackground ) );
		const [ , json ] = markup.match( /data-swiper-config="([^"]*)"/ );

		return JSON.parse(
			json.replace( /&quot;/g, '"' ).replace( /&amp;/g, '&' ),
		);
	}

	/**
	 * @param {string} name
	 * @return {Object} The named fixture.
	 */
	function fixture( name ) {
		return FIXTURES.find( ( candidate ) => candidate.name === name );
	}

	it( 'omits slidesPerGroup entirely when no tier groups', () => {
		// Staying silent is what keeps pre-2.4 saves byte-identical, which is
		// why those attributes needed no deprecation.
		const config = configOf( fixture( 'defaults' ) );

		expect( config.slidesPerGroup ).toBeUndefined();
		expect( config.breakpoints[ 768 ].slidesPerGroup ).toBeUndefined();
		expect( config.breakpoints[ 1024 ].slidesPerGroup ).toBeUndefined();
	} );

	it( 'emits slidesPerGroup at every tier once any tier groups', () => {
		// Swiper merges a breakpoint over the base, so a tier still stepping one
		// at a time has to say so or it inherits the wider group.
		const config = configOf( fixture( 'grouped-stepping-one-tier' ) );

		expect( config.slidesPerGroup ).toBe( 1 );
		expect( config.breakpoints[ 768 ].slidesPerGroup ).toBe( 1 );
		expect( config.breakpoints[ 1024 ].slidesPerGroup ).toBe( 3 );
	} );

	it( 'caps a group at its own tier’s slides per view', () => {
		const config = configOf( fixture( 'grouped-stepping-over-capped' ) );

		expect( config.slidesPerGroup ).toBe( 2 );
		expect( config.breakpoints[ 768 ].slidesPerGroup ).toBe( 3 );
	} );

	it( 'omits paginationType for the default bullets', () => {
		expect( configOf( fixture( 'defaults' ) ).paginationType ).toBeUndefined();
	} );

	it( 'emits paginationType for a non-default type', () => {
		expect( configOf( fixture( 'pagination-fraction' ) ).paginationType ).toBe(
			'fraction',
		);
	} );

	it( 'omits allowTouchMove while dragging is on', () => {
		expect(
			configOf( fixture( 'defaults' ) ).allowTouchMove,
		).toBeUndefined();
	} );

	it( 'emits allowTouchMove false once dragging is off', () => {
		expect( configOf( fixture( 'interaction-off' ) ).allowTouchMove ).toBe(
			false,
		);
	} );

	it( 'pins every tier to one slide per view for a non-slide effect', () => {
		const config = configOf(
			fixture( 'effect-fade-with-multi-view-attributes' ),
		);

		expect( config.slidesPerView ).toBe( 1 );
		expect( config.breakpoints[ 768 ].slidesPerView ).toBe( 1 );
		expect( config.breakpoints[ 1024 ].slidesPerView ).toBe( 1 );
		expect( config.slidesPerGroup ).toBeUndefined();
	} );

	it( 'turns equalHeight into autoHeight false', () => {
		expect( configOf( fixture( 'equal-height' ) ).autoHeight ).toBe( false );
		expect( configOf( fixture( 'defaults' ) ).autoHeight ).toBe( true );
	} );

	it( 'adds a loop buffer only for overflow and loop together', () => {
		expect(
			configOf( fixture( 'overflow-peek' ) ).loopAdditionalSlides,
		).toBeUndefined();
		expect(
			configOf( fixture( 'overflow-peek-loop' ) ).loopAdditionalSlides,
		).toBe( 1 );
	} );

	it( 'carries the autoplay block through, pause button included', () => {
		expect( configOf( fixture( 'autoplay-with-pause-button' ) ).autoplay ).toEqual(
			{
				delay: 2500,
				disableOnInteraction: false,
				pauseOnMouseEnter: true,
				showPauseButton: true,
			},
		);
	} );

	it( 'omits autoplay entirely when it is off', () => {
		expect( configOf( fixture( 'defaults' ) ).autoplay ).toBeUndefined();
	} );
} );

describe( 'slider classes', () => {
	/**
	 * @param {string} name
	 * @return {string} The class attribute of the block root.
	 */
	function rootClassesOf( name ) {
		const fixture = FIXTURES.find( ( candidate ) => candidate.name === name );
		const markup = serialize( buildSlider( fixture, slideBackground ) );

		return markup.match( /<div class="([^"]*)"/ )[ 1 ].split( ' ' );
	}

	it( 'emits the inset class for the current default', () => {
		expect( rootClassesOf( 'defaults' ) ).toContain(
			'glidepress-slider--arrows-inset',
		);
	} );

	it( 'emits no placement class for overlay', () => {
		const classes = rootClassesOf( 'arrows-overlay' );

		expect( classes ).not.toContain( 'glidepress-slider--arrows-inset' );
		expect( classes ).not.toContain( 'glidepress-slider--arrows-gutter' );
	} );

	it( 'emits no placement class when arrows are hidden', () => {
		const classes = rootClassesOf( 'arrows-off-with-gutter-placement' );

		expect( classes ).not.toContain( 'glidepress-slider--arrows-gutter' );
		expect( classes ).not.toContain( 'glidepress-slider--arrows-inset' );
	} );

	it( 'emits no pagination-below class for the default overlay placement', () => {
		expect( rootClassesOf( 'defaults' ) ).not.toContain(
			'glidepress-slider--pagination-below',
		);
	} );
} );
