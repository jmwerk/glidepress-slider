import metadata from '../block.json';
import { sliderChecks, spokenName } from '../checks';

const DEFAULTS = Object.fromEntries(
	Object.entries( metadata.attributes ).map( ( [ name, { default: value } ] ) => [
		name,
		value,
	] ),
);

let next = 0;
const block = ( name, attributes = {}, innerBlocks = [] ) => ( {
	clientId: `${ name }-${ ++next }`,
	name,
	attributes,
	innerBlocks,
} );
const filled = () =>
	block( 'glidepress/slide', {}, [ block( 'core/paragraph', { content: 'Hi' } ) ] );
const ids = ( attributes, track ) =>
	sliderChecks( { ...DEFAULTS, ...attributes }, track ).map( ( { id } ) => id );

describe( 'sliderChecks', () => {
	it( 'finds nothing wrong with a filled slider', () => {
		expect( ids( {}, [ filled(), filled() ] ) ).toEqual( [] );
	} );

	it( 'asks for a second slide', () => {
		expect( ids( {}, [ filled() ] ) ).toEqual( [ 'few-slides' ] );
	} );

	it( 'counts a Query Slides block as enough slides', () => {
		expect( ids( {}, [ block( 'glidepress/query' ) ] ) ).toEqual( [] );
	} );

	it( 'puts the missing pause button first, as an error', () => {
		const [ first ] = sliderChecks(
			{ ...DEFAULTS, autoplay: true, autoplayShowPauseButton: false },
			[ filled() ],
		);
		expect( first ).toMatchObject( { id: 'pause-button', status: 'error' } );
	} );

	it( 'warns of autoplay too fast to read, never for a ticker', () => {
		const two = [ filled(), filled() ];
		expect( ids( { autoplay: true, autoplayDelay: 2000 }, two ) ).toEqual( [ 'fast-autoplay' ] );
		expect( ids( { autoplay: true, autoplayDelay: 3000 }, two ) ).toEqual( [] );
		expect( ids( { autoplay: false, autoplayDelay: 1000 }, two ) ).toEqual( [] );
		expect(
			ids( { marquee: true, autoplayDelay: 1000, slidesPerViewDesktop: 1 }, two ),
		).toEqual( [] );
	} );

	it( 'warns of a slide with more text than its time allows', () => {
		const words = ( count ) => Array.from( { length: count }, () => 'word' ).join( ' ' );
		const wordy = ( attributes = {} ) =>
			block( 'glidepress/slide', attributes, [
				block( 'core/heading', { content: '<strong>Big</strong> news' } ),
				block( 'core/group', {}, [
					block( 'core/paragraph', { content: words( 24 ) } ),
				] ),
			] );
		const brief = filled();
		const heavy = wordy();

		const [ check ] = sliderChecks(
			{ ...DEFAULTS, autoplay: true, autoplayDelay: 4000 },
			[ brief, heavy ],
		);
		expect( check ).toMatchObject( {
			id: 'text-heavy',
			status: 'warning',
			action: 'select',
			target: heavy.clientId,
		} );

		// The slide's own time counts in place of the slider's, either way.
		expect(
			ids( { autoplay: true, autoplayDelay: 4000 }, [ brief, wordy( { autoplayDelay: 6000 } ) ] ),
		).toEqual( [] );
		expect(
			ids( { autoplay: true, autoplayDelay: 6000 }, [ brief, wordy( { autoplayDelay: 3000 } ) ] ),
		).toEqual( [ 'text-heavy' ] );
		expect( ids( { autoplay: true, autoplayDelay: 5000 }, [ brief, wordy() ] ) ).toEqual( [] );

		// Nothing moves on its own: no deadline to read by.
		expect( ids( { autoplay: false, autoplayDelay: 1000 }, [ brief, wordy() ] ) ).toEqual( [] );

		// A nested slider's text is not this slider's to time.
		const nesting = block( 'glidepress/slide', {}, [
			block( 'glidepress/slider', {}, [ wordy() ] ),
		] );
		expect( ids( { autoplay: true, autoplayDelay: 4000 }, [ brief, nesting ] ) ).toEqual( [] );
	} );

	it( 'asks a ticker for its pause button too', () => {
		expect(
			ids(
				{ marquee: true, autoplayShowPauseButton: false },
				Array.from( { length: 6 }, filled ),
			),
		).toEqual( [ 'pause-button' ] );
	} );

	it( 'asks a ticker for more slides than fit on screen', () => {
		const [ check ] = sliderChecks(
			{ ...DEFAULTS, marquee: true, slidesPerViewDesktop: 4 },
			[ filled(), filled(), filled() ],
		);
		expect( check ).toMatchObject( { id: 'ticker-short', action: 'add-slide' } );
		expect( check.message ).toContain( '5' );
	} );

	it( 'warns that a loop has too few slides to wrap', () => {
		const three = {
			loop: true,
			slidesPerViewDesktop: 3,
			slidesPerGroupDesktop: 3,
		};
		const track = ( n ) => Array.from( { length: n }, filled );

		const [ check ] = sliderChecks( { ...DEFAULTS, ...three }, track( 5 ) );
		expect( check ).toMatchObject( { id: 'loop-short', action: 'add-slide' } );
		expect( check.message ).toContain( '6' );

		expect( ids( three, track( 6 ) ) ).toEqual( [] );
		expect( ids( { ...three, loop: false }, track( 5 ) ) ).toEqual( [] );
		// One slide at a time needs only two.
		expect( ids( { loop: true }, track( 2 ) ) ).toEqual( [] );
		// A ticker has its own check.
		expect( ids( { ...three, marquee: true }, track( 5 ) ) ).not.toContain( 'loop-short' );
	} );

	it( 'points at the first empty slide', () => {
		const empty = block( 'glidepress/slide', {}, [
			block( 'core/image' ),
			block( 'core/paragraph' ),
		] );
		const [ check ] = sliderChecks( DEFAULTS, [ filled(), empty, block( 'glidepress/slide' ) ] );
		expect( check ).toMatchObject( { id: 'empty-slide', target: empty.clientId } );
		expect( check.message ).toBe( '2 slides are empty.' );
	} );

	it( 'leaves the slide being worked on alone', () => {
		const blank = block( 'glidepress/slide' );
		expect(
			sliderChecks( DEFAULTS, [ filled(), blank ], blank.clientId ).map( ( { id } ) => id ),
		).toEqual( [] );
	} );

	it( 'does not call a slide with only a background empty', () => {
		const backdrop = block( 'glidepress/slide', {
			style: { background: { backgroundImage: { url: 'a.jpg' } } },
		} );
		expect( ids( {}, [ filled(), backdrop ] ) ).toEqual( [] );
	} );

	it( 'finds images without alternative text, however deep', () => {
		const image = block( 'core/image', { url: 'a.jpg', alt: '' } );
		const nested = block( 'glidepress/slide', {}, [ block( 'core/group', {}, [ image ] ) ] );
		const [ check ] = sliderChecks( DEFAULTS, [ filled(), nested ] );
		expect( check ).toMatchObject( { id: 'image-alt', target: image.clientId } );
		expect( check.message ).toBe( '1 image has no alternative text for screen readers.' );
	} );

	describe( 'linked slides', () => {
		const linked = ( attributes, inner = [ block( 'core/paragraph', { content: 'Hi' } ) ] ) =>
			block( 'glidepress/slide', { linkUrl: 'https://example.com', ...attributes }, inner );

		it( 'flags a link with nothing to name it', () => {
			const bare = linked();
			const [ check ] = sliderChecks( DEFAULTS, [ filled(), bare, linked() ] );
			expect( check ).toMatchObject( { id: 'link-name', target: bare.clientId } );
			expect( check.message ).toMatch( /^2 linked slides have no name/ );
		} );

		it( 'accepts a Link name, or a heading the link takes its name from', () => {
			const heading = block( 'core/group', {}, [
				block( 'core/heading', { content: 'Spring sale' } ),
			] );
			expect(
				ids( {}, [ linked( { linkLabel: 'Spring sale' } ), linked( {}, [ heading ] ) ] ),
			).toEqual( [] );
		} );

		it( 'does not count an empty heading, or a nested slider’s', () => {
			const nested = block( 'glidepress/slider', {}, [
				block( 'glidepress/slide', {}, [ block( 'core/heading', { content: 'Inner' } ) ] ),
			] );
			expect(
				ids( {}, [
					linked( {}, [
						block( 'core/heading', { content: ' ' } ),
						block( 'core/paragraph', { content: 'Hi' } ),
					] ),
					linked( {}, [ nested ] ),
				] ),
			).toEqual( [ 'link-name' ] );
		} );

		it( 'checks a Query Slides template, whose post title names it', () => {
			const query = ( inner ) =>
				block( 'glidepress/query', {}, [ linked( {}, inner ) ] );
			expect( ids( {}, [ query() ] ) ).toEqual( [ 'link-name' ] );
			expect( ids( {}, [ query( [ block( 'core/post-title' ) ] ) ] ) ).toEqual( [] );
		} );

		it( 'leaves unlinked slides alone', () => {
			expect( ids( {}, [ filled(), linked( { linkUrl: '' } ) ] ) ).toEqual( [] );
		} );
	} );

	describe( 'duplicate names', () => {
		const withOthers = ( ariaLabel, others ) =>
			sliderChecks( { ...DEFAULTS, ariaLabel }, [ filled(), filled() ], null, others ).map(
				( { id } ) => id,
			);

		it( 'flags a name another slider on the page has, ignoring case and spaces', () => {
			expect( withOthers( ' Customer Stories ', [ 'customer stories' ] ) ).toEqual( [
				'duplicate-name',
			] );
		} );

		it( 'treats two unnamed sliders as both called “Slider”', () => {
			expect( spokenName( '' ) ).toBe( 'slider' );
			expect( withOthers( '', [ spokenName( undefined ) ] ) ).toEqual( [ 'duplicate-name' ] );
		} );

		it( 'says nothing for distinct names, or a slider alone', () => {
			expect( withOthers( 'News', [ 'events', 'slider' ] ) ).toEqual( [] );
			expect( withOthers( '', [] ) ).toEqual( [] );
		} );
	} );
} );
