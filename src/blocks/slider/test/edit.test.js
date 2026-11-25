/**
 * The inspector had no coverage while every control was written out by hand.
 * Now that they come from a descriptor table, these assertions are what says the
 * table still produces the same sidebar: every label present, the conditional
 * controls appearing and disappearing on the same attributes, and a descriptor
 * writing the attribute it names. Each one passes against the hand-written
 * version too, so it characterises the sidebar rather than the mapper.
 */
/* eslint-disable-next-line import/no-extraneous-dependencies --
   `act` has no @wordpress/element re-export; react itself comes in with
   @wordpress/scripts, which is what renders these controls in the first place. */
import { act } from 'react';
import { createRoot } from '@wordpress/element';

import Edit, { isUntouchedSlider } from '../edit';

jest.mock( '@wordpress/block-editor', () => ( {
	BlockControls: ( { children } ) => <div>{ children }</div>,
	InspectorControls: ( { children, group = 'settings' } ) => (
		<div data-inspector-group={ group }>{ children }</div>
	),
	InnerBlocks: () => <div />,
	MediaPlaceholder: ( { children } ) => (
		<div data-media-placeholder>{ children }</div>
	),
	MediaUpload: () => null,
	__experimentalBlockAlignmentMatrixControl: ( { label } ) => (
		<div data-matrix={ label } />
	),
	store: 'core/block-editor',
	MediaUploadCheck: ( { children } ) => <>{ children }</>,
	useBlockProps: ( props ) => props,
	ColorPalette: ( { 'aria-label': label } ) => (
		<div data-color-palette={ label } />
	),
} ) );

// A Proxy rather than a spread: spreading the real module runs its getters at
// mock time, which trips over @wordpress/data's own circular imports.
jest.mock( '@wordpress/data', () => {
	const actual = jest.requireActual( '@wordpress/data' );
	const useSelect = ( fn ) =>
		fn( () => ( {
			getBlockCount: () => 3,
			getBlocks: () => global.innerBlocks ?? [],
			getDeviceType: () =>
				global.noPreviewDevice ? undefined : global.previewDevice ?? 'Desktop',
		} ) );
	const useDispatch = ( store ) =>
		store === 'core/editor'
			? { setDeviceType: global.setDeviceType }
			: { replaceBlocks: jest.fn() };

	return new Proxy( actual, {
		get: ( target, prop ) => {
			if ( prop === 'useSelect' ) {
				return useSelect;
			}
			return prop === 'useDispatch' ? useDispatch : target[ prop ];
		},
	} );
} );

const ATTRIBUTES = {
	ariaLabel: 'Gallery',
	effect: 'slide',
	speed: 300,
	loop: false,
	autoplay: true,
	autoplayDelay: 5000,
	autoplayPauseOnHover: true,
	autoplayShowPauseButton: true,
	arrows: true,
	arrowPlacement: 'overlay',
	pagination: true,
	paginationType: 'bullets',
	paginationPlacement: 'overlay',
	keyboard: true,
	draggable: true,
	overflow: false,
	equalHeight: false,
	slidesPerViewMobile: 1,
	slidesPerViewTablet: 2,
	slidesPerViewDesktop: 3,
	slidesPerGroupMobile: 1,
	slidesPerGroupTablet: 1,
	slidesPerGroupDesktop: 2,
	spaceBetweenMobile: 20,
	spaceBetweenTablet: 30,
	spaceBetweenDesktop: 40,
	arrowColor: '#ffffff',
	arrowBackground: 'rgba(0,0,0,0.5)',
	arrowBorderRadius: 50,
	arrowSize: 44,
	paginationColor: '#007aff',
	paginationColorInactive: 'rgba(0,0,0,0.3)',
	paginationSize: 8,
};

const LABELS = [
	'ARIA Label',
	'Loop',
	'Random order',
	'Minimum height (Desktop)',
	'Equal height slides',
	'Overflow / peek effect',
	'Effect',
	'Duration (ms)',
	'Enable autoplay',
	'Continuous scroll (marquee)',
	'Delay (ms)',
	'Pause on hover',
	'Show pause button',
	'Autoplay for reduced motion',
	'Show arrows',
	'Show pagination',
	'Link to each slide',
	'Keyboard navigation',
	'Drag and swipe',
	'Show thumbnails',
	'Size (px)',
	'Border radius (%)',
	'Icon color',
	'Background color',
	'Type',
	'Dot size (px)',
	'Active dot color',
	'Inactive dot color',
	'Device',
	'Slides per view (Desktop)',
	'Slides to advance (Desktop)',
	'Space between (px) (Desktop)',
];

global.IS_REACT_ACT_ENVIRONMENT = true;

// ToggleGroupControl measures its options; jsdom has no ResizeObserver.
global.ResizeObserver = class {
	observe() {}
	unobserve() {}
	disconnect() {}
};

let container;
let root;

function setup( overrides = {} ) {
	const setAttributes = jest.fn();
	container = document.createElement( 'div' );
	document.body.appendChild( container );
	root = createRoot( container );

	const render = () =>
		root.render(
			<Edit
				attributes={ { ...ATTRIBUTES, ...overrides } }
				setAttributes={ setAttributes }
				clientId="abc"
			/>,
		);
	setAttributes.rerender = () => act( render );

	act( render );

	// A collapsed PanelBody does not render its children, so every panel has to
	// be opened before any of its controls exist in the DOM.
	act( () => {
		container
			.querySelectorAll(
				'.components-panel__body-toggle[aria-expanded="false"]',
			)
			.forEach( ( button ) => button.click() );
	} );

	return setAttributes;
}

afterEach( () => {
	act( () => root.unmount() );
	container.remove();
	delete global.previewDevice;
	delete global.setDeviceType;
	delete global.innerBlocks;
	delete global.noPreviewDevice;
} );

// The visible half of a HintLabel: the label text sits directly in the span,
// with the tooltip button beside it.
const hintLabels = () =>
	[ ...container.querySelectorAll( '.glidepress-hint' ) ].map( ( el ) =>
		el.firstChild?.textContent?.trim(),
	);

describe( 'Edit inspector', () => {
	it( 'renders every control label exactly once, bar the two Placements', () => {
		setup();
		const labels = hintLabels();

		LABELS.forEach( ( label ) => {
			expect( labels.filter( ( l ) => l === label ) ).toHaveLength( 1 );
		} );
		expect( labels.filter( ( l ) => l === 'Placement' ) ).toHaveLength( 2 );
		expect( labels ).toHaveLength( LABELS.length + 2 );
	} );

	it( 'hides the autoplay detail controls when autoplay is off', () => {
		setup( { autoplay: false } );
		const labels = hintLabels();

		expect( labels ).toContain( 'Enable autoplay' );
		expect( labels ).not.toContain( 'Delay (ms)' );
		expect( labels ).not.toContain( 'Pause on hover' );
		expect( labels ).not.toContain( 'Show pause button' );
		expect( labels ).not.toContain( 'Autoplay for reduced motion' );
	} );

	it( 'drops pagination placement for the progress bar and dot size off bullets', () => {
		setup( { paginationType: 'progressbar' } );
		const labels = hintLabels();

		expect( labels.filter( ( l ) => l === 'Placement' ) ).toHaveLength( 1 );
		expect( labels ).not.toContain( 'Dot size (px)' );
	} );

	it( 'hides whole panels when arrows and pagination are off', () => {
		setup( { arrows: false, pagination: false } );
		const labels = hintLabels();

		expect( labels ).not.toContain( 'Icon color' );
		expect( labels ).not.toContain( 'Active dot color' );
		expect( labels ).not.toContain( 'Type' );
	} );

	it( 'disables the slide-only settings under a non-slide effect', () => {
		setup( { effect: 'fade' } );
		const disabled = [ ...container.querySelectorAll( '.glidepress-hint' ) ]
			.filter( ( el ) => {
				const field = el.closest(
					'.components-base-control, .components-toggle-control',
				);
				return field?.querySelector( ':disabled' );
			} )
			.map( ( el ) => el.firstChild?.textContent?.trim() );

		expect( disabled ).toEqual(
			expect.arrayContaining( [
				'Equal height slides',
				'Overflow / peek effect',
				'Slides per view (Desktop)',
			] ),
		);
	} );

	it( 'writes the attribute its descriptor names', () => {
		const setAttributes = setup();
		const loop = [ ...container.querySelectorAll( 'input[type=checkbox]' ) ]
			.map( ( input ) => ( {
				input,
				label: input
					.closest( '.components-toggle-control' )
					?.querySelector( '.glidepress-hint' )
					?.firstChild?.textContent?.trim(),
			} ) )
			.find( ( entry ) => entry.label === 'Loop' );

		expect( loop ).toBeDefined();
		act( () => {
			loop.input.click();
		} );
		expect( setAttributes ).toHaveBeenCalledWith( { loop: true } );
	} );

	it( 'caps slides to advance at the selected tier slides per view', () => {
		setup();
		const numbers = [
			...container.querySelectorAll( 'input[type=number]' ),
		].map( ( el ) => el.getAttribute( 'max' ) );

		// Desktop is the seeded tier: 3 per view, so the group caps at 3.
		expect( numbers ).toContain( '3' );
	} );

	it( 'puts the appearance panels in the Styles tab and the rest in Settings', () => {
		setup();
		const groupOf = ( label ) =>
			[ ...container.querySelectorAll( '.glidepress-hint' ) ]
				.find( ( el ) => el.firstChild?.textContent?.trim() === label )
				?.closest( '[data-inspector-group]' )
				?.dataset.inspectorGroup;

		expect( groupOf( 'Icon color' ) ).toBe( 'styles' );
		expect( groupOf( 'Dot size (px)' ) ).toBe( 'styles' );
		expect( groupOf( 'Loop' ) ).toBe( 'settings' );
		expect( groupOf( 'Slides per view (Desktop)' ) ).toBe( 'settings' );
	} );

	it( 'resets a style panel to the block.json defaults', async () => {
		const setAttributes = setup( { arrowSize: 60, arrowColor: '#ff0000' } );

		// Async: the menu's Popover positions itself a tick later, and that
		// update has to land inside this test, not the next one.
		await act( async () => {
			document
				.querySelector( 'button[aria-label="Arrows options"]' )
				.click();
		} );
		const resetAll = [ ...document.querySelectorAll( '[role="menuitem"]' ) ].find(
			( item ) => item.textContent.trim() === 'Reset all',
		);
		expect( resetAll ).toBeDefined();
		await act( async () => resetAll.click() );

		expect( setAttributes ).toHaveBeenCalledWith( {
			arrowPlacement: 'inset',
			arrowSize: 44,
			arrowBorderRadius: 50,
			arrowColor: '#ffffff',
			arrowBackground: 'rgba(0,0,0,0.5)',
		} );
	} );

	it( 'follows the editor device preview into the Responsive panel', () => {
		const help = () =>
			[ ...container.querySelectorAll( '.components-base-control__help' ) ]
				.map( ( el ) => el.textContent )
				.find( ( text ) => text.startsWith( 'Applies' ) );

		const rerender = setup().rerender;
		expect( help() ).toBe( 'Applies at 1024px and up.' );

		global.previewDevice = 'Mobile';
		rerender();

		expect( help() ).toBe( 'Applies below 768px.' );
	} );
} );

describe( 'Edit device tiers', () => {
	const deviceButton = ( name ) =>
		[ ...container.querySelectorAll( '[role="radio"], button' ) ].find(
			( el ) => el.textContent.trim() === name,
		);

	it( 'switches the editor preview when a tier is picked', () => {
		global.setDeviceType = jest.fn();
		setup();

		act( () => deviceButton( 'Tablet' ).click() );

		expect( global.setDeviceType ).toHaveBeenCalledWith( 'Tablet' );
	} );

	it( 'falls back to its own state where there is no preview device', () => {
		global.noPreviewDevice = true;
		setup();

		act( () => deviceButton( 'Mobile' ).click() );

		expect( hintLabels() ).toContain( 'Slides per view (Mobile)' );
	} );

	it( 'shows arrows and pagination per tier as rows of device buttons', () => {
		const setAttributes = setup( { hideArrowsTablet: true } );
		const row = ( label ) =>
			[ ...container.querySelectorAll( '[role="group"]' ) ].find(
				( el ) => el.getAttribute( 'aria-label' ) === label,
			);

		const arrowsRow = row( 'Arrows on' );
		expect( row( 'Pagination on' ) ).toBeDefined();
		const pressed = [ ...arrowsRow.querySelectorAll( 'button' ) ].map(
			( button ) => [
				button.getAttribute( 'aria-label' ),
				button.getAttribute( 'aria-pressed' ),
			],
		);
		expect( pressed ).toEqual( [
			[ 'Mobile', 'true' ],
			[ 'Tablet', 'false' ],
			[ 'Desktop', 'true' ],
		] );

		act( () => arrowsRow.querySelector( '[aria-label="Tablet"]' ).click() );
		expect( setAttributes ).toHaveBeenCalledWith( { hideArrowsTablet: false } );
	} );
} );

describe( 'Edit extension points', () => {
	const { addFilter, removeAllFilters } = require( '@wordpress/hooks' );

	afterEach( () => {
		removeAllFilters( 'glidepress-slider.inspector.general' );
		removeAllFilters( 'glidepress-slider.options.effect' );
	} );

	it( 'appends what a filter returns to its panel', () => {
		addFilter( 'glidepress-slider.inspector.general', 'test/extra', ( items, props ) => [
			...items,
			<p key="x" data-extra>{ props.device }</p>,
		] );
		setup();

		expect( container.querySelector( '[data-extra]' )?.textContent ).toBe( 'Desktop' );
	} );

	it( 'extends a select and keeps a saved value it lacks', () => {
		const { slotOptions } = require( '../edit' );
		addFilter( 'glidepress-slider.options.effect', 'test/cube', ( options ) => [
			...options,
			{ label: 'Cube', value: 'cube' },
		] );

		expect( slotOptions( 'effect', [ { label: 'Slide', value: 'slide' } ], 'cube' ) ).toEqual( [
			{ label: 'Slide', value: 'slide' },
			{ label: 'Cube', value: 'cube' },
		] );
		expect(
			slotOptions( 'effect', [ { label: 'Slide', value: 'slide' } ], 'tilt' ).pop(),
		).toEqual( { value: 'tilt', label: 'tilt (saved value)' } );
	} );
} );

describe( 'Edit canvas', () => {
	const block = ( name, attributes = {}, innerBlocks = [] ) => ( {
		clientId: `${ name }-${ Math.random() }`,
		name,
		attributes,
		innerBlocks,
	} );

	it( 'offers the media placeholder while the slider is untouched', () => {
		global.innerBlocks = [
			block( 'glidepress/slide', {}, [ block( 'core/image' ) ] ),
		];
		setup();

		expect( container.querySelector( '[data-media-placeholder]' ) ).not.toBeNull();
		expect( container.textContent ).toContain( 'Start with empty slides' );
	} );

	it( 'pages through the slides and reports where it is', () => {
		global.innerBlocks = Array.from( { length: 5 }, () =>
			block( 'glidepress/slide', { style: { color: { background: '#000' } } } ),
		);
		setup( { slidesPerViewDesktop: 2 } );
		const position = () =>
			container.querySelector( '.glidepress-slider-editor__position' ).textContent;

		expect( position() ).toBe( 'Slides 1–2 of 5' );
		act( () => container.querySelector( '[aria-label="Next slide"]' ).click() );
		expect( position() ).toBe( 'Slides 2–3 of 5' );
		// Four positions for five slides two at a time.
		expect( container.querySelectorAll( '.glidepress-slider-editor__dot' ) ).toHaveLength( 4 );
	} );

	it( 'sets one content position on every slide, Query Slides template included', () => {
		global.innerBlocks = [
			block( 'glidepress/slide', { contentPosition: 'top left', style: {} } ),
			block( 'glidepress/query', {}, [ block( 'glidepress/slide' ) ] ),
		];
		setup();

		expect(
			container.querySelector( '[data-matrix="Content position of every slide"]' ),
		).not.toBeNull();
	} );
} );

describe( 'Edit inspector in marquee mode', () => {
	it( 'swaps the stepping controls for the marquee speed', () => {
		setup( { marquee: true, marqueeSpeed: 4000 } );
		const labels = hintLabels();

		expect( labels ).toContain( 'Time per slide (ms)' );
		expect( labels ).toContain( 'Pause on hover' );
		expect( labels ).not.toContain( 'Delay (ms)' );
		expect( labels ).not.toContain( 'Show pause button' );
		expect( labels ).not.toContain( 'Autoplay for reduced motion' );
		// The arrow and pagination style panels go with the controls they style.
		expect( labels ).not.toContain( 'Icon color' );
		expect( labels ).not.toContain( 'Active dot color' );
	} );

	it( 'is a slide-effect option', () => {
		setup( { effect: 'fade', marquee: true } );
		const labels = hintLabels();

		expect( labels ).not.toContain( 'Time per slide (ms)' );
		expect( labels ).toContain( 'Icon color' );
	} );
} );

describe( 'isUntouchedSlider', () => {
	const block = ( name, attributes = {}, innerBlocks = [] ) => ( {
		name,
		attributes,
		innerBlocks,
	} );
	const freshSlide = () =>
		block( 'glidepress/slide', {}, [
			block( 'core/image' ),
			block( 'core/paragraph', { placeholder: 'Slide content…' } ),
		] );

	it( 'is true for the slides inserting a slider creates', () => {
		expect(
			isUntouchedSlider( [ freshSlide(), freshSlide(), freshSlide() ] ),
		).toBe( true );
	} );

	it.each( [
		[
			'an image',
			block( 'glidepress/slide', {}, [
				block( 'core/image', { url: 'https://example.test/a.jpg' } ),
			] ),
		],
		[
			'text',
			block( 'glidepress/slide', {}, [
				block( 'core/paragraph', { content: 'Hello' } ),
			] ),
		],
		[
			'another block',
			block( 'glidepress/slide', {}, [ block( 'core/heading' ) ] ),
		],
		[
			'a slide background',
			block( 'glidepress/slide', { style: { color: { background: '#000' } } } ),
		],
		[ 'a Query Slides block', block( 'glidepress/query' ) ],
	] )( 'is false once there is %s', ( _label, changed ) => {
		expect( isUntouchedSlider( [ freshSlide(), changed ] ) ).toBe( false );
	} );

	it( 'is false for an empty slider', () => {
		expect( isUntouchedSlider( [] ) ).toBe( false );
	} );
} );
