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
	BlockSettingsMenuControls: ( { children } ) => (
		<div data-settings-menu>
			{ children( { selectedClientIds: [ 'abc' ], onClose: () => {} } ) }
		</div>
	),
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
			get: ( _scope, name ) =>
				name === 'copiedSettings'
					? global.copiedSettings
					: ! global.showTip || undefined,
			getDeviceType: () =>
				global.noPreviewDevice ? undefined : global.previewDevice ?? 'Desktop',
		} ) );
	const useDispatch = ( store ) =>
		store === 'core/editor'
			? { setDeviceType: global.setDeviceType }
			: { replaceBlocks: jest.fn(), set: global.setPreference };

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

// Every label a carousel with autoplay, arrows and the indicator shows.
const LABELS = [
	'Slides on screen',
	'Space between (px)',
	'Show edges of the next slides',
	'Minimum height',
	'Transition speed',
	'Play automatically',
	'Time on each slide (seconds)',
	'Pause on hover',
	'Show pause button',
	'Play for visitors who prefer less motion',
	'Show arrows',
	'Show position indicator',
	'Show thumbnails',
	'Loop',
	'Random order',
	'Link to each slide',
	'Equal height slides',
	'Slides to move at a time',
	'Drag and swipe',
	'Arrow keys move the slides',
	'Name for screen readers',
	'Size (px)',
	'Corner rounding (%)',
	'Arrow color',
	'Background color',
	'Style',
	'Dot size (px)',
	'Current slide color',
	'Other slides color',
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

const radio = ( name ) =>
	[ ...container.querySelectorAll( '[role="radio"]' ) ].find(
		( el ) => el.textContent.trim() === name,
	);

const panelOf = ( label ) =>
	[ ...container.querySelectorAll( '.glidepress-hint' ) ]
		.find( ( el ) => el.firstChild?.textContent?.trim() === label )
		?.closest( '.components-panel__body' )
		?.querySelector( '.components-panel__body-title' )
		?.textContent?.trim();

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

	it( 'groups the settings into Layout, Motion, Controls and More settings', () => {
		setup();

		expect( panelOf( 'Slides on screen' ) ).toBe( 'Layout' );
		expect( panelOf( 'Transition speed' ) ).toBe( 'Motion' );
		expect( panelOf( 'Show arrows' ) ).toBe( 'Controls' );
		expect( panelOf( 'Loop' ) ).toBe( 'More settings' );
	} );

	it( 'opens on the slider type, with only Layout expanded', () => {
		const setAttributes = jest.fn();
		container = document.createElement( 'div' );
		document.body.appendChild( container );
		root = createRoot( container );
		act( () =>
			root.render(
				<Edit
					attributes={ ATTRIBUTES }
					setAttributes={ setAttributes }
					clientId="abc"
				/>,
			),
		);

		expect( radio( 'Carousel' )?.getAttribute( 'aria-checked' ) ).toBe( 'true' );
		expect(
			[
				...container.querySelectorAll(
					'[data-inspector-group="settings"] .components-panel__body.is-opened',
				),
			].map(
				( el ) => el.querySelector( '.components-panel__body-title' ).textContent,
			),
		).toEqual( [ 'Layout' ] );
		// The first screen stays short: the type, then at most eight settings.
		expect(
			container.querySelectorAll(
				'[data-inspector-group="settings"] .is-opened .glidepress-hint',
			).length,
		).toBeLessThanOrEqual( 8 );
	} );

	it( 'shows a single slider only what one slide at a time uses', () => {
		setup( {
			slidesPerViewTablet: 1,
			slidesPerViewDesktop: 1,
			slidesPerGroupDesktop: 1,
		} );
		const labels = hintLabels();

		expect( labels ).toContain( 'Transition' );
		expect( labels ).not.toContain( 'Slides on screen' );
		expect( labels ).not.toContain( 'Slides to move at a time' );
	} );

	it( 'hides the slide-only settings under another effect instead of greying them', () => {
		setup( { effect: 'fade' } );
		const labels = hintLabels();

		expect( labels ).not.toContain( 'Show edges of the next slides' );
		expect( labels ).not.toContain( 'Equal height slides' );
		expect( labels ).not.toContain( 'Slides on screen' );
		expect(
			container.querySelectorAll( '[data-inspector-group] :disabled' ),
		).toHaveLength( 0 );
	} );

	it( 'keeps a setting the type does not use visible while it is on', () => {
		setup( { effect: 'fade', overflow: true } );

		expect( hintLabels() ).toContain( 'Show edges of the next slides' );
	} );

	it( 'hides the autoplay detail controls when autoplay is off', () => {
		setup( { autoplay: false } );
		const labels = hintLabels();

		expect( labels ).toContain( 'Play automatically' );
		expect( labels ).not.toContain( 'Time on each slide (seconds)' );
		expect( labels ).not.toContain( 'Pause on hover' );
		expect( labels ).not.toContain( 'Show pause button' );
	} );

	it( 'drops pagination placement for the progress bar and dot size off dots', () => {
		setup( { paginationType: 'progressbar' } );
		const labels = hintLabels();

		expect( labels.filter( ( l ) => l === 'Placement' ) ).toHaveLength( 1 );
		expect( labels ).not.toContain( 'Dot size (px)' );
	} );

	it( 'hides whole style panels when arrows and the indicator are off', () => {
		setup( { arrows: false, pagination: false } );
		const labels = hintLabels();

		expect( labels ).not.toContain( 'Arrow color' );
		expect( labels ).not.toContain( 'Current slide color' );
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

	it( 'turns the pause button back on with autoplay', () => {
		const setAttributes = setup( { autoplay: false, autoplayShowPauseButton: false } );
		const toggle = [ ...container.querySelectorAll( '.components-toggle-control' ) ]
			.find( ( el ) => el.textContent.includes( 'Play automatically' ) )
			.querySelector( 'input' );

		act( () => toggle.click() );

		expect( setAttributes ).toHaveBeenCalledWith( {
			autoplay: true,
			autoplayShowPauseButton: true,
		} );
	} );

	it( 'puts the appearance panels in the Styles tab and the rest in Settings', () => {
		setup();
		const groupOf = ( label ) =>
			[ ...container.querySelectorAll( '.glidepress-hint' ) ]
				.find( ( el ) => el.firstChild?.textContent?.trim() === label )
				?.closest( '[data-inspector-group]' )
				?.dataset.inspectorGroup;

		expect( groupOf( 'Arrow color' ) ).toBe( 'styles' );
		expect( groupOf( 'Dot size (px)' ) ).toBe( 'styles' );
		expect( groupOf( 'Loop' ) ).toBe( 'settings' );
		expect( groupOf( 'Slides on screen' ) ).toBe( 'settings' );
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

	it( 'colours the arrows and indicator together', () => {
		const setAttributes = setup();
		const light = [ ...container.querySelectorAll( '[data-inspector-group="styles"] button' ) ].find(
			( button ) => button.textContent === 'Light',
		);

		act( () => light.click() );

		expect( setAttributes ).toHaveBeenCalledWith(
			expect.objectContaining( { arrowColor: '#111111', paginationColor: '#ffffff' } ),
		);
	} );

	it( 'applies an arrow style preset', () => {
		const setAttributes = setup();
		expect( radio( 'Circle' )?.getAttribute( 'aria-checked' ) ).toBe( 'true' );

		act( () => radio( 'Square' ).click() );

		expect( setAttributes ).toHaveBeenCalledWith( { arrowBorderRadius: 0 } );
	} );
} );

describe( 'Edit slider type', () => {
	it( 'turns a carousel into a ticker', () => {
		const setAttributes = setup();

		act( () => radio( 'Ticker' ).click() );

		expect( setAttributes ).toHaveBeenCalledWith(
			expect.objectContaining( { effect: 'slide', marquee: true } ),
		);
	} );

	it( 'turns it back into one slide at a time', () => {
		const setAttributes = setup();

		act( () => radio( 'Single' ).click() );

		expect( setAttributes ).toHaveBeenCalledWith(
			expect.objectContaining( {
				slidesPerViewDesktop: 1,
				slidesPerGroupDesktop: 1,
			} ),
		);
	} );

	it( 'shows a ticker its speed and none of the stepping controls', () => {
		setup( { marquee: true, marqueeSpeed: 4000 } );
		const labels = hintLabels();

		expect( labels ).toContain( 'Speed' );
		expect( labels ).toContain( 'Pause on hover' );
		expect( labels ).toContain( 'Slides on screen' );
		[
			'Transition speed',
			'Play automatically',
			'Show pause button',
			'Show arrows',
			'Show position indicator',
			'Loop',
			// The arrow and indicator style panels go with the controls they style.
			'Arrow color',
			'Current slide color',
		].forEach( ( label ) => expect( labels ).not.toContain( label ) );
	} );

	it( 'is a slide-effect option', () => {
		setup( { effect: 'fade', marquee: true } );
		const labels = hintLabels();

		expect( labels ).not.toContain( 'Speed' );
		expect( labels ).toContain( 'Arrow color' );
	} );
} );

describe( 'Edit timings', () => {
	it( 'shows a stored speed as its preset', () => {
		setup( { speed: 600 } );

		expect( radio( 'Slow' )?.getAttribute( 'aria-checked' ) ).toBe( 'true' );
		expect( container.querySelector( '[aria-label="Transition speed in seconds"]' ) ).toBeNull();
	} );

	it( 'opens any other stored speed on Custom, in seconds', () => {
		setup( { speed: 450 } );

		expect( radio( 'Custom' )?.getAttribute( 'aria-checked' ) ).toBe( 'true' );
		const range = [ ...container.querySelectorAll( 'input[type=number]' ) ].find(
			( input ) => input.value === '0.45',
		);
		expect( range ).toBeDefined();
	} );

	it( 'writes a preset in milliseconds', () => {
		const setAttributes = setup();

		act( () => radio( 'Fast' ).click() );

		expect( setAttributes ).toHaveBeenCalledWith( { speed: 200 } );
	} );

	it( 'shows the autoplay delay in seconds', () => {
		setup( { autoplayDelay: 2500 } );

		expect(
			[ ...container.querySelectorAll( 'input[type=number]' ) ].some(
				( input ) => input.value === '2.5',
			),
		).toBe( true );
	} );
} );

describe( 'Edit device rows', () => {
	const field = ( label ) =>
		[ ...container.querySelectorAll( 'input' ) ].find(
			( input ) =>
				container.querySelector( `label[for="${ input.id }"]` )?.textContent ===
				label,
		);

	it( 'shows every device side by side', () => {
		setup();

		expect( field( 'Slides on screen (Mobile)' )?.value ).toBe( '1' );
		expect( field( 'Slides on screen (Tablet)' )?.value ).toBe( '2' );
		expect( field( 'Slides on screen (Desktop)' )?.value ).toBe( '3' );
	} );

	it( 'caps the step on each device at that device’s slides on screen', () => {
		setup();

		expect( field( 'Slides to move at a time (Tablet)' )?.getAttribute( 'max' ) ).toBe( '2' );
		expect( field( 'Slides to move at a time (Desktop)' )?.getAttribute( 'max' ) ).toBe( '3' );
	} );

	it( 'previews a device from its name', () => {
		global.setDeviceType = jest.fn();
		setup();

		act( () =>
			container
				.querySelector( '[aria-label="Preview on Tablet (768px to 1023px)"]' )
				.click(),
		);

		expect( global.setDeviceType ).toHaveBeenCalledWith( 'Tablet' );
	} );

	it( 'marks the device being previewed', () => {
		global.previewDevice = 'Mobile';
		setup();

		const previewed = [ ...container.querySelectorAll( '.glidepress-device-row__cell.is-previewed' ) ];
		expect( previewed.length ).toBeGreaterThan( 0 );
		previewed.forEach( ( cell ) =>
			expect( cell.textContent ).toContain( 'Mobile' ),
		);
	} );

	it( 'falls back to its own state where there is no preview device', () => {
		global.noPreviewDevice = true;
		setup();

		act( () =>
			container
				.querySelector( '[aria-label="Preview on Mobile (below 768px)"]' )
				.click(),
		);

		expect(
			container.querySelector( '.glidepress-device-row__cell.is-previewed' )
				.textContent,
		).toContain( 'Mobile' );
	} );

	it( 'shows one field while every device shares a value', () => {
		const setAttributes = setup( {
			spaceBetweenMobile: 24,
			spaceBetweenTablet: 24,
			spaceBetweenDesktop: 24,
		} );

		expect( field( 'Space between (px) (Tablet)' ) ).toBeUndefined();
		const shared = field( 'Space between (px)' );
		expect( shared?.value ).toBe( '24' );

		act( () => {
			const setter = Object.getOwnPropertyDescriptor(
				window.HTMLInputElement.prototype,
				'value',
			).set;
			setter.call( shared, '30' );
			shared.dispatchEvent( new window.Event( 'input', { bubbles: true } ) );
		} );

		expect( setAttributes ).toHaveBeenCalledWith( {
			spaceBetweenMobile: 30,
			spaceBetweenTablet: 30,
			spaceBetweenDesktop: 30,
		} );
	} );

	it( 'splits a shared value per device on request', () => {
		setup( {
			spaceBetweenMobile: 24,
			spaceBetweenTablet: 24,
			spaceBetweenDesktop: 24,
		} );
		const split = [ ...container.querySelectorAll( 'button' ) ].find(
			( button ) =>
				button.textContent === 'Set per device' &&
				button.closest( '.glidepress-device-row' ).textContent.includes( 'Space between' ),
		);

		act( () => split.click() );

		expect( field( 'Space between (px) (Tablet)' )?.value ).toBe( '24' );
	} );

	it( 'joins differing devices on the previewed device’s value', () => {
		const setAttributes = setup();
		const join = [ ...container.querySelectorAll( 'button' ) ].find(
			( button ) =>
				button.textContent === 'Same on every device' &&
				button.closest( '.glidepress-device-row' ).textContent.includes( 'Space between' ),
		);

		act( () => join.click() );

		expect( setAttributes ).toHaveBeenCalledWith( {
			spaceBetweenMobile: 40,
			spaceBetweenTablet: 40,
			spaceBetweenDesktop: 40,
		} );
	} );

	it( 'shows a saved height no unit control can show as text', () => {
		setup( { minHeightDesktop: 'calc(50vh + 2rem)' } );

		expect( field( 'Minimum height (Desktop)' )?.value ).toBe( 'calc(50vh + 2rem)' );
	} );

	it( 'shows arrows and the indicator per device as rows of device buttons', () => {
		const setAttributes = setup( { hideArrowsTablet: true } );
		const row = ( label ) =>
			[ ...container.querySelectorAll( '[role="group"]' ) ].find(
				( el ) => el.getAttribute( 'aria-label' ) === label,
			);

		const arrowsRow = row( 'Arrows on' );
		expect( row( 'Indicator on' ) ).toBeDefined();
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

describe( 'Edit slider check', () => {
	const slide = ( content ) => ( {
		clientId: `slide-${ content }`,
		name: 'glidepress/slide',
		attributes: {},
		innerBlocks: [
			{
				clientId: `p-${ content }`,
				name: 'core/paragraph',
				attributes: { content },
				innerBlocks: [],
			},
		],
	} );

	it( 'asks for a second slide', () => {
		global.innerBlocks = [ slide( 'One' ) ];
		setup();

		expect( container.querySelector( '.glidepress-slider-check' )?.textContent ).toContain(
			'Add another slide',
		);
	} );

	it( 'says nothing when all is well', () => {
		global.innerBlocks = [ slide( 'One' ), slide( 'Two' ) ];
		setup();

		expect( container.querySelector( '.glidepress-slider-check' ) ).toBeNull();
	} );

	it( 'fixes a missing pause button in one click', () => {
		global.innerBlocks = [ slide( 'One' ), slide( 'Two' ) ];
		const setAttributes = setup( { autoplayShowPauseButton: false } );
		const fix = [ ...container.querySelectorAll( '.glidepress-slider-check button' ) ].find(
			( button ) => button.textContent === 'Show pause button',
		);

		act( () => fix.click() );

		expect( setAttributes ).toHaveBeenCalledWith( { autoplayShowPauseButton: true } );
	} );

	it( 'slows autoplay too fast to read in one click', () => {
		global.innerBlocks = [ slide( 'One' ), slide( 'Two' ) ];
		const setAttributes = setup( { autoplayDelay: 1500 } );
		const fix = [ ...container.querySelectorAll( '.glidepress-slider-check button' ) ].find(
			( button ) => button.textContent === 'Use 5 seconds',
		);

		act( () => fix.click() );

		expect( setAttributes ).toHaveBeenCalledWith( { autoplayDelay: 5000 } );
	} );
} );

describe( 'first-run tip', () => {
	afterEach( () => {
		delete global.showTip;
		delete global.setPreference;
	} );

	it( 'shows until dismissed, then remembers it for the user', () => {
		global.showTip = true;
		global.setPreference = jest.fn();
		setup();
		const tip = container.querySelector( '.glidepress-first-run' );
		expect( tip?.textContent ).toContain( 'Three steps to a slider' );

		act( () => tip.querySelector( 'button' ).click() );

		expect( global.setPreference ).toHaveBeenCalledWith(
			'glidepress-slider',
			'firstRunTipDismissed',
			true,
		);
	} );

	it( 'stays away once dismissed', () => {
		global.setPreference = jest.fn();
		setup();
		expect( container.querySelector( '.glidepress-first-run' ) ).toBeNull();
	} );
} );

describe( 'copy and paste settings', () => {
	afterEach( () => {
		delete global.copiedSettings;
		delete global.setPreference;
	} );
	const item = ( text ) =>
		[ ...container.querySelectorAll( '[data-settings-menu] button' ) ].find(
			( button ) => button.textContent === text,
		);

	it( 'copies every setting but the name into the user’s preferences', () => {
		global.setPreference = jest.fn();
		setup( { arrows: false } );

		expect( item( 'Paste slider settings' ).getAttribute( 'aria-disabled' ) ).toBe( 'true' );
		act( () => item( 'Copy slider settings' ).click() );

		const [ [ scope, key, copied ] ] = global.setPreference.mock.calls;
		expect( [ scope, key ] ).toEqual( [ 'glidepress-slider', 'copiedSettings' ] );
		expect( copied.arrows ).toBe( false );
		expect( copied ).not.toHaveProperty( 'ariaLabel' );
	} );

	it( 'pastes only settings it knows', () => {
		global.setPreference = jest.fn();
		global.copiedSettings = { arrows: false, ariaLabel: 'Other', bogus: 1 };
		const setAttributes = setup();

		act( () => item( 'Paste slider settings' ).click() );

		expect( setAttributes ).toHaveBeenCalledWith( { arrows: false } );
	} );
} );

describe( 'Reset all settings', () => {
	it( 'resets on a second click, keeping the name', () => {
		const setAttributes = setup( { arrows: false } );
		const reset = () =>
			[ ...container.querySelectorAll( '.glidepress-reset-settings button' ) ][ 0 ];

		act( () => reset().click() );
		expect( setAttributes ).not.toHaveBeenCalled();
		expect( reset().textContent ).toBe( 'Click again to reset' );

		act( () => reset().click() );
		const [ [ written ] ] = setAttributes.mock.calls;
		expect( written.arrows ).toBe( true );
		expect( written ).not.toHaveProperty( 'ariaLabel' );
	} );
} );

describe( 'Edit extension points', () => {
	const { addFilter, removeAllFilters } = require( '@wordpress/hooks' );
	const PANELS = {
		responsive: 'Layout',
		layout: 'Layout',
		transition: 'Motion',
		autoplay: 'Motion',
		motion: 'Motion',
		navigation: 'Controls',
		controls: 'Controls',
		general: 'More settings',
		advanced: 'More settings',
	};

	afterEach( () => {
		Object.keys( PANELS ).forEach( ( name ) =>
			removeAllFilters( `glidepress-slider.inspector.${ name }` ),
		);
		removeAllFilters( 'glidepress-slider.options.effect' );
	} );

	it.each( Object.entries( PANELS ) )(
		'renders the %s slot in %s',
		( name, title ) => {
			addFilter( `glidepress-slider.inspector.${ name }`, 'test/extra', ( items, props ) => [
				...items,
				<p key="x" data-extra>{ props.device }</p>,
			] );
			setup();

			const extra = container.querySelector( '[data-extra]' );
			expect( extra?.textContent ).toBe( 'Desktop' );
			expect(
				extra
					.closest( '.components-panel__body' )
					.querySelector( '.components-panel__body-title' ).textContent,
			).toBe( title );
		},
	);

	it( 'shows a panel only an extension fills', () => {
		addFilter( 'glidepress-slider.inspector.navigation', 'test/extra', () => [
			<p key="x" data-extra>extra</p>,
		] );
		setup( { marquee: true, thumbnails: false, arrows: false, pagination: false } );

		expect( container.querySelector( '[data-extra]' ) ).not.toBeNull();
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

	describe( 'mirrors what publishes', () => {
		const slides = () =>
			Array.from( { length: 4 }, () =>
				block( 'glidepress/slide', { style: { color: { background: '#000' } } } ),
			);
		const has = ( selector ) => container.querySelector( selector ) !== null;

		it( 'draws no arrows or dots the slider does not publish, and pages from the bar', () => {
			global.innerBlocks = slides();
			setup( { arrows: false, pagination: false } );

			expect( has( '.glidepress-slider-editor__arrow' ) ).toBe( false );
			expect( has( '.glidepress-slider-editor__pagination' ) ).toBe( false );
			expect( has( '[aria-label="Show later slides"]' ) ).toBe( true );
		} );

		it( 'hides them on the device being previewed', () => {
			global.innerBlocks = slides();
			setup( { hideArrowsDesktop: true, hidePaginationDesktop: true } );

			expect( has( '.glidepress-slider-editor__arrow' ) ).toBe( false );
			expect( has( '.glidepress-slider-editor__pagination' ) ).toBe( false );
		} );

		it( 'draws the indicator style and placement', () => {
			global.innerBlocks = slides();
			setup( { paginationType: 'fraction', paginationPlacement: 'below' } );

			const fraction = container.querySelector(
				'.glidepress-slider-editor > .glidepress-slider-editor__pagination--fraction',
			);
			expect( fraction?.textContent ).toBe( '1 / 2' );
		} );

		it( 'draws a progress bar inside the slides', () => {
			global.innerBlocks = slides();
			setup( { paginationType: 'progressbar', paginationPlacement: 'below' } );

			expect(
				has( '.glidepress-slider-editor__stage > .glidepress-slider-editor__pagination--progressbar' ),
			).toBe( true );
		} );

		it( 'draws the pause button with autoplay, and always for a ticker', () => {
			global.innerBlocks = slides();
			setup( { autoplay: false } );
			expect( has( '.glidepress-slider-editor__pause' ) ).toBe( false );
			act( () => root.unmount() );
			container.remove();

			setup( { autoplay: true } );
			expect( has( '.glidepress-slider-editor__pause' ) ).toBe( true );
			act( () => root.unmount() );
			container.remove();

			setup( { autoplay: false, marquee: true } );
			expect( has( '.glidepress-slider-editor__pause' ) ).toBe( true );
			expect( has( '.glidepress-slider-editor__arrow' ) ).toBe( false );
		} );

		it( 'names the dot and thumbnail rows for screen readers', () => {
			global.innerBlocks = slides();
			setup( { thumbnails: true } );

			expect( container.querySelector( '[role="group"][aria-label="Slide positions"]' ) ).not.toBeNull();
			expect( container.querySelector( '[role="group"][aria-label="Slide thumbnails"]' ) ).not.toBeNull();
		} );

		it( 'draws thumbnails, peek and the minimum height', () => {
			global.innerBlocks = slides();
			setup( { thumbnails: true, overflow: true, minHeightMobile: '300px' } );

			expect( container.querySelectorAll( '.glidepress-slider-editor__thumb' ) ).toHaveLength( 4 );
			const frame = container.querySelector( '.glidepress-slider-editor' );
			expect( frame.classList ).toContain( 'glidepress-slider-editor--overflow' );
			expect( frame.classList ).toContain( 'glidepress-slider-editor--thumbnails' );
			expect( frame.style.getPropertyValue( '--gp-editor-min-height' ) ).toBe( '300px' );
			expect( container.querySelector( 'style' )?.textContent ).toContain( 'opacity: 0.7' );
		} );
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
