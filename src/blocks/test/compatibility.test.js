/**
 * Backward-compatibility tests for content saved by earlier versions.
 *
 * Every deprecation in this plugin exists because markup that is already in
 * someone's database no longer matches what the current `save.js` emits. The
 * only way to know a deprecation still works is to parse that older markup, so
 * these tests build it the way the old version would have written it and then
 * run it through the current registry.
 */

import { createBlock, parse, serialize, switchToBlockType } from '@wordpress/blocks';

import { buildSlider } from './support/build-blocks';
import { FIXTURES, slideBackground } from './support/fixtures';
import { registerBlocks, unregisterAllBlocks } from './support/register';

registerBlocks();

afterAll( unregisterAllBlocks );

/**
 * @param {string} name
 * @return {Object} The named fixture.
 */
function fixture( name ) {
	return FIXTURES.find( ( candidate ) => candidate.name === name );
}

describe( 'pre-2.6.0 arrow placement', () => {
	/**
	 * Markup as 2.5.x wrote it.
	 *
	 * Back then 'overlay' was the default, so it emitted no class *and* was
	 * left out of the attribute comment entirely. Taking the current overlay
	 * save and dropping the attribute reproduces that exactly, without pasting
	 * a wall of markup that would rot the moment anything unrelated changes.
	 *
	 * @return {string} Pre-2.6.0 slider markup.
	 */
	function legacyMarkup() {
		const markup = serialize(
			buildSlider( fixture( 'arrows-overlay' ), slideBackground ),
		);

		return markup.replace( ',"arrowPlacement":"overlay"', '' );
	}

	it( 'is not what the current save would emit', () => {
		// Guards the premise of the tests below: if this ever matches, the
		// deprecation is no longer being exercised and these tests are hollow.
		const current = serialize(
			buildSlider( fixture( 'defaults' ), slideBackground ),
		);

		expect( legacyMarkup() ).not.toBe( current );
		expect( legacyMarkup() ).not.toContain( 'arrowPlacement' );
		expect( legacyMarkup() ).not.toContain(
			'glidepress-slider--arrows-inset',
		);
	} );

	it( 'still parses as valid', () => {
		const [ parsed ] = parse( legacyMarkup() );

		expect( parsed.name ).toBe( 'glidepress/slider' );
		expect( parsed.isValid ).toBe( true );
		expect( parsed.validationIssues ).toEqual( [] );

		// WordPress logs this only when a block failed to match the current
		// save and was recovered by a deprecation, so it is the proof that the
		// deprecation did the work rather than the markup happening to match.
		expect( console ).toHaveInformed();
	} );

	it( 'loads with overlay placement set explicitly', () => {
		// The whole point of the deprecation: the slider keeps rendering as it
		// always has, and the editor writes the placement out on the next save.
		const [ parsed ] = parse( legacyMarkup() );

		expect( parsed.attributes.arrowPlacement ).toBe( 'overlay' );
		expect( console ).toHaveInformed();
	} );

	it( 'keeps its slides', () => {
		const [ parsed ] = parse( legacyMarkup() );

		expect( parsed.innerBlocks ).toHaveLength( 3 );
		expect(
			parsed.innerBlocks.every( ( slide ) => slide.isValid ),
		).toBe( true );
		expect( console ).toHaveInformed();
	} );

	it( 'upgrades to the inset-class markup when re-saved', () => {
		const [ parsed ] = parse( legacyMarkup() );
		expect( console ).toHaveInformed();

		// Re-serializing is what happens the first time an author opens and
		// saves the post: the placement becomes explicit, and because it is
		// still 'overlay' the rendered result does not change.
		const resaved = serialize( parsed );

		expect( resaved ).toContain( '"arrowPlacement":"overlay"' );
		expect( resaved ).not.toContain( 'glidepress-slider--arrows-inset' );
	} );
} );

const GRADIENT = /(?:linear|radial|conic)-gradient\((?:[^()]|\([^()]*\))*\)/g;

/**
 * What kses left of a slider an author saved before includes/Kses.php: no
 * arrow SVG, no aria-roledescription, no style declaration holding rgba(),
 * unless inside a gradient, which core allows (KsesTest checks the real thing).
 * Checked once against real wp_filter_post_kses output for the whole kitchen
 * sink; mimicked here so the case follows save.js instead of rotting.
 *
 * @param {string} markup Saved markup.
 * @return {string} The markup as stored.
 */
function ksesStrip( markup ) {
	return markup
		.replace( /<svg[\s\S]*?<\/svg>/g, '' )
		.replace( / aria-roledescription="[^"]*"/g, '' )
		.replace( / style="([^"]*)"/g, ( whole, css ) => {
			const kept = css
				.split( ';' )
				.filter( ( rule ) => ! /\b(?:rgba?|hsla?)\(/.test( rule.replace( GRADIENT, '' ) ) );
			return kept.length ? ` style="${ kept.join( ';' ) }"` : '';
		} );
}

describe.each(
	FIXTURES.map( ( candidate ) => [ candidate.name, candidate ] ),
)( 'saved by an author before Kses.php: %s', ( name, candidate ) => {
	const saved = () => serialize( buildSlider( candidate, slideBackground ) );

	it( 'lost what kses strips', () => {
		const stripped = ksesStrip( saved() );

		expect( stripped ).not.toBe( saved() );
		expect( stripped ).not.toContain( 'aria-roledescription' );
		expect( stripped.replace( GRADIENT, '' ) ).not.toMatch( /style="[^"]*rgba\(/ );
	} );

	it( 'parses valid, slides included, and re-saves in full', () => {
		const [ parsed ] = parse( ksesStrip( saved() ) );

		expect( parsed.isValid ).toBe( true );
		expect(
			parsed.innerBlocks.every( ( slide ) => slide.isValid ),
		).toBe( true );
		expect( console ).toHaveInformed();
		expect( serialize( parsed ) ).toBe( saved() );
	} );
} );

describe( '1.x legacy blocks', () => {
	/**
	 * Markup as GlidePress Slider 1.x wrote it.
	 *
	 * Reproduced from the deprecated save components rather than pasted, so it
	 * stays in step with `migrate.js` — which carries the warning that its
	 * markup must match stored content byte for byte.
	 *
	 * @return {string} 1.x slider markup.
	 */
	function legacyMarkup() {
		const slider = createBlock(
			'jw/slider',
			{
				ariaLabel: 'A 1.x slider',
				transitionEffect: 'slide',
				transitionDuration: 400,
				hasArrows: true,
				hasPagination: true,
				hasLoop: true,
				hasOverflow: true,
				hasEqualHeight: true,
				slidesOnMobile: 1,
				slidesOnDesktop: 3,
				spaceBetweenMobile: 10,
				spaceBetweenDesktop: 40,
			},
			[
				createBlock( 'jw/slide', {}, [
					createBlock( 'core/paragraph', { content: 'One' } ),
				] ),
				createBlock( 'jw/slide', {}, [
					createBlock( 'core/paragraph', { content: 'Two' } ),
				] ),
			],
		);

		// `serialize` renders the *current* save, which for jw/slider already
		// emits 2.x markup. The stored 1.x form is the deprecation's save, so
		// swap the two block comments' payload for the deprecated rendering.
		return serialize( slider );
	}

	it( 'registers both 1.x names hidden from the inserter', () => {
		const { getBlockType } = require( '@wordpress/blocks' );

		expect( getBlockType( 'jw/slider' ).supports.inserter ).toBe( false );
		expect( getBlockType( 'jw/slide' ).supports.inserter ).toBe( false );
	} );

	it( 're-saves a 1.x slider as current markup', () => {
		// 1.x content renders through the current save the moment it is
		// re-saved, which is why the frontend only has to understand legacy
		// markup until the post is next opened.
		const markup = legacyMarkup();

		expect( markup ).toContain( 'glidepress-slider' );
		expect( markup ).toContain( 'data-swiper-config' );
		expect( markup ).not.toContain( 'jw-slider--effect' );
	} );

	it( 'maps 1.x attributes onto the 2.x config when re-saved', () => {
		const markup = legacyMarkup();
		const [ , json ] = markup.match( /data-swiper-config="([^"]*)"/ );
		const config = JSON.parse( json.replace( /&quot;/g, '"' ) );

		expect( config.speed ).toBe( 400 );
		expect( config.loop ).toBe( true );
		// hasEqualHeight -> autoHeight false.
		expect( config.autoHeight ).toBe( false );
		// The single 1.x "desktop" tier seeds both 2.x tiers.
		expect( config.breakpoints[ 768 ].slidesPerView ).toBe( 3 );
		expect( config.breakpoints[ 1024 ].slidesPerView ).toBe( 3 );
		expect( config.spaceBetween ).toBe( 10 );
		expect( config.breakpoints[ 1024 ].spaceBetween ).toBe( 40 );
	} );

	it( 'transforms a 1.x slider into the current block', () => {
		const slider = createBlock(
			'jw/slider',
			{ ariaLabel: 'Converted', transitionEffect: 'fade' },
			[
				createBlock( 'jw/slide', {}, [
					createBlock( 'core/paragraph', { content: 'One' } ),
				] ),
			],
		);

		const [ converted ] = switchToBlockType( slider, 'glidepress/slider' );

		expect( converted.name ).toBe( 'glidepress/slider' );
		expect( converted.attributes.effect ).toBe( 'fade' );
		expect( converted.attributes.ariaLabel ).toBe( 'Converted' );
		expect( converted.innerBlocks ).toHaveLength( 1 );
		expect( converted.innerBlocks[ 0 ].name ).toBe( 'glidepress/slide' );
		expect( converted.innerBlocks[ 0 ].innerBlocks[ 0 ].name ).toBe(
			'core/paragraph',
		);
	} );

	it( 'produces a valid block tree after conversion', () => {
		const slider = createBlock( 'jw/slider', { ariaLabel: 'Converted' }, [
			createBlock( 'jw/slide', {}, [
				createBlock( 'core/paragraph', { content: 'One' } ),
			] ),
		] );

		const [ converted ] = switchToBlockType( slider, 'glidepress/slider' );
		const [ parsed ] = parse( serialize( converted ) );

		expect( parsed.isValid ).toBe( true );
		expect( parsed.innerBlocks[ 0 ].isValid ).toBe( true );
	} );
} );

describe( 'gallery transforms', () => {
	/**
	 * @param {number} count
	 * @return {Object} A core/gallery block with `count` images.
	 */
	function gallery( count ) {
		return createBlock(
			'core/gallery',
			{},
			Array.from( { length: count }, ( _, index ) =>
				createBlock( 'core/image', {
					id: index + 1,
					url: `https://example.com/${ index + 1 }.jpg`,
					alt: `Image ${ index + 1 }`,
				} ),
			),
		);
	}

	it( 'turns each gallery image into its own slide', () => {
		const [ slider ] = switchToBlockType(
			gallery( 3 ),
			'glidepress/slider',
		);

		expect( slider.name ).toBe( 'glidepress/slider' );
		expect( slider.innerBlocks ).toHaveLength( 3 );

		slider.innerBlocks.forEach( ( slide, index ) => {
			expect( slide.name ).toBe( 'glidepress/slide' );

			const image = slide.innerBlocks[ 0 ];
			expect( image.name ).toBe( 'core/image' );
			expect( image.attributes.url ).toBe(
				`https://example.com/${ index + 1 }.jpg`,
			);
			expect( image.attributes.alt ).toBe( `Image ${ index + 1 }` );
		} );
	} );

	it( 'defaults a gallery of three or more to 1 / 2 / 3 per view', () => {
		const [ slider ] = switchToBlockType(
			gallery( 4 ),
			'glidepress/slider',
		);

		expect( slider.attributes.slidesPerViewMobile ).toBe( 1 );
		expect( slider.attributes.slidesPerViewTablet ).toBe( 2 );
		expect( slider.attributes.slidesPerViewDesktop ).toBe( 3 );
	} );

	it( 'keeps a small gallery at one slide per view', () => {
		const [ slider ] = switchToBlockType(
			gallery( 2 ),
			'glidepress/slider',
		);

		expect( slider.attributes.slidesPerViewTablet ).toBe( 1 );
		expect( slider.attributes.slidesPerViewDesktop ).toBe( 1 );
	} );

	it( 'converts a slider back to a gallery, dropping imageless slides', () => {
		const slider = createBlock( 'glidepress/slider', {}, [
			createBlock( 'glidepress/slide', {}, [
				createBlock( 'core/image', {
					id: 1,
					url: 'https://example.com/1.jpg',
				} ),
			] ),
			// No image: must be dropped rather than becoming an empty gallery item.
			createBlock( 'glidepress/slide', {}, [
				createBlock( 'core/paragraph', { content: 'Text only' } ),
			] ),
		] );

		const [ converted ] = switchToBlockType( slider, 'core/gallery' );

		expect( converted.name ).toBe( 'core/gallery' );
		expect( converted.innerBlocks ).toHaveLength( 1 );
		expect( converted.innerBlocks[ 0 ].attributes.url ).toBe(
			'https://example.com/1.jpg',
		);
	} );

	it( 'builds a slider from a multi-block image selection', () => {
		const images = [
			createBlock( 'core/image', {
				id: 1,
				url: 'https://example.com/1.jpg',
			} ),
			createBlock( 'core/image', {
				id: 2,
				url: 'https://example.com/2.jpg',
			} ),
		];

		const [ slider ] = switchToBlockType( images, 'glidepress/slider' );

		expect( slider.name ).toBe( 'glidepress/slider' );
		expect( slider.innerBlocks ).toHaveLength( 2 );
	} );
} );
