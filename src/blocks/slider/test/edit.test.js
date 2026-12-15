/**
 * The inspector had no coverage while every control was written out by hand.
 * Now that they come from a descriptor table, these assertions are what says the
 * table still produces the same sidebar: every label present, the conditional
 * controls appearing and disappearing on the same attributes, and a descriptor
 * writing the attribute it names. Each one passes against the hand-written
 * version too, so it characterises the sidebar rather than the mapper.
 */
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
	getColorClassName: ( context, slug ) => `has-${ slug }-${ context }`,
	useSettings: () => [],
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
	'Centre the current slide',
	'Show edges of the next slides',
	'Slide up and down',
	'Minimum height',
	'Transition speed',
	'Play automatically',
	'Time on each slide (seconds)',
	'Pause on hover',
	'Show pause button',
	'Show countdown',
	'Slow zoom',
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
	'Glide freely',
	'Arrow keys move the slides',
	'Trackpad and mouse wheel move the slides',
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

async function setup( overrides = {} ) {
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
	setAttributes.rerender = () => act( async () => render() );

	await act( async () => render() );

	// A collapsed PanelBody does not render its children, so every panel has to
	// be opened before any of its controls exist in the DOM.
	await act( async () => {
		container
			.querySelectorAll(
				'.components-panel__body-toggle[aria-expanded="false"]',
			)
			.forEach( ( button ) => button.click() );
	} );

	return setAttributes;
}

afterEach( async () => {
	await act( async () => root.unmount() );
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
	it( 'renders every control label exactly once, bar the two Placements', async () => {
		await setup();
		const labels = hintLabels();

		LABELS.forEach( ( label ) => {
			expect( labels.filter( ( l ) => l === label ) ).toHaveLength( 1 );
		} );
		expect( labels.filter( ( l ) => l === 'Placement' ) ).toHaveLength( 2 );
		expect( labels ).toHaveLength( LABELS.length + 2 );
	} );

	it( 'names every control with text, not an element', async () => {
		await setup( { speed: 450 } );

		expect( container.querySelectorAll( '[aria-label*="[object"]' ) ).toHaveLength( 0 );
		expect(
			container.querySelector( '[role="radiogroup"][aria-label="Transition speed"]' ),
		).not.toBeNull();
		expect(
			container.querySelector( 'input[type="range"][aria-label="Time on each slide (seconds)"]' ),
		).not.toBeNull();
	} );

	it( 'groups the settings into Layout, Motion, Controls and More settings', async () => {
		await setup();

		expect( panelOf( 'Slides on screen' ) ).toBe( 'Layout' );
		expect( panelOf( 'Transition speed' ) ).toBe( 'Motion' );
		expect( panelOf( 'Show arrows' ) ).toBe( 'Controls' );
		expect( panelOf( 'Loop' ) ).toBe( 'More settings' );
	} );

	it( 'opens on the slider type, with only Layout expanded', async () => {
		const setAttributes = jest.fn();
		container = document.createElement( 'div' );
		document.body.appendChild( container );
		root = createRoot( container );
		await act( async () =>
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

	it( 'shows a single slider only what one slide at a time uses', async () => {
		await setup( {
			slidesPerViewTablet: 1,
			slidesPerViewDesktop: 1,
			slidesPerGroupDesktop: 1,
		} );
		const labels = hintLabels();

		expect( labels ).toContain( 'Transition' );
		expect( labels ).not.toContain( 'Slides on screen' );
		expect( labels ).not.toContain( 'Slides to move at a time' );
	} );

	it( 'hides the slide-only settings under another effect instead of greying them', async () => {
		await setup( { effect: 'fade' } );
		const labels = hintLabels();

		expect( labels ).not.toContain( 'Show edges of the next slides' );
		expect( labels ).not.toContain( 'Equal height slides' );
		expect( labels ).not.toContain( 'Slides on screen' );
		expect(
			container.querySelectorAll( '[data-inspector-group] :disabled' ),
		).toHaveLength( 0 );
	} );

	it( 'keeps a setting the type does not use visible while it is on', async () => {
		await setup( { effect: 'fade', overflow: true } );

		expect( hintLabels() ).toContain( 'Show edges of the next slides' );
	} );

	it( 'explains the minimum height as the slide height while vertical', async () => {
		const hintOf = ( label ) =>
			[ ...container.querySelectorAll( '.glidepress-hint' ) ]
				.find( ( el ) => el.firstChild?.textContent?.trim() === label )
				?.querySelector( '.glidepress-hint__icon' )
				?.getAttribute( 'aria-label' );

		await setup();
		expect( hintOf( 'Minimum height' ) ).toMatch( /^The least height/ );
		await act( async () => root.unmount() );
		container.remove();
		await setup( { vertical: true } );
		expect( hintOf( 'Minimum height' ) ).toMatch( /^The height of every slide/ );
	} );

	it( 'hides the autoplay detail controls when autoplay is off', async () => {
		await setup( { autoplay: false } );
		const labels = hintLabels();

		expect( labels ).toContain( 'Play automatically' );
		expect( labels ).not.toContain( 'Time on each slide (seconds)' );
		expect( labels ).not.toContain( 'Pause on hover' );
		expect( labels ).not.toContain( 'Show pause button' );
		expect( labels ).not.toContain( 'Show countdown' );
		expect( labels ).not.toContain( 'Slow zoom' );
	} );

	it( 'drops pagination placement for the progress bar and dot size off dots', async () => {
		await setup( { paginationType: 'progressbar' } );
		const labels = hintLabels();

		expect( labels.filter( ( l ) => l === 'Placement' ) ).toHaveLength( 1 );
		expect( labels ).not.toContain( 'Dot size (px)' );
	} );

	it( 'hides whole style panels when arrows and the indicator are off', async () => {
		await setup( { arrows: false, pagination: false } );
		const labels = hintLabels();

		expect( labels ).not.toContain( 'Arrow color' );
		expect( labels ).not.toContain( 'Current slide color' );
	} );

	it( 'writes the attribute its descriptor names', async () => {
		const setAttributes = await setup();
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
		await act( async () => {
			loop.input.click();
		} );
		expect( setAttributes ).toHaveBeenCalledWith( { loop: true } );
	} );

	it( 'turns the pause button back on with autoplay', async () => {
		const setAttributes = await setup( { autoplay: false, autoplayShowPauseButton: false } );
		const toggle = [ ...container.querySelectorAll( '.components-toggle-control' ) ]
			.find( ( el ) => el.textContent.includes( 'Play automatically' ) )
			.querySelector( 'input' );

		await act( async () => toggle.click() );

		expect( setAttributes ).toHaveBeenCalledWith( {
			autoplay: true,
			autoplayShowPauseButton: true,
		} );
	} );

	it( 'puts the appearance panels in the Styles tab and the rest in Settings', async () => {
		await setup();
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
		const setAttributes = await setup( { arrowSize: 60, arrowColor: '#ff0000' } );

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

	it( 'colours the arrows and indicator together', async () => {
		const setAttributes = await setup();
		const light = [ ...container.querySelectorAll( '[data-inspector-group="styles"] button' ) ].find(
			( button ) => button.textContent === 'Light',
		);

		await act( async () => light.click() );

		expect( setAttributes ).toHaveBeenCalledWith(
			expect.objectContaining( { arrowColor: '#111111', paginationColor: '#ffffff' } ),
		);
	} );

	it( 'applies an arrow style preset', async () => {
		const setAttributes = await setup();
		expect( radio( 'Circle' )?.getAttribute( 'aria-checked' ) ).toBe( 'true' );

		await act( async () => radio( 'Square' ).click() );

		expect( setAttributes ).toHaveBeenCalledWith( { arrowBorderRadius: 0 } );
	} );
} );

describe( 'Edit slider type', () => {
	it( 'turns a carousel into a ticker', async () => {
		const setAttributes = await setup();

		await act( async () => radio( 'Ticker' ).click() );

		expect( setAttributes ).toHaveBeenCalledWith(
			expect.objectContaining( { effect: 'slide', marquee: true } ),
		);
	} );

	it( 'turns it back into one slide at a time', async () => {
		const setAttributes = await setup();

		await act( async () => radio( 'Single' ).click() );

		expect( setAttributes ).toHaveBeenCalledWith(
			expect.objectContaining( {
				slidesPerViewDesktop: 1,
				slidesPerGroupDesktop: 1,
			} ),
		);
	} );

	it( 'shows a ticker its speed and none of the stepping controls', async () => {
		await setup( { marquee: true, marqueeSpeed: 4000 } );
		const labels = hintLabels();

		[
			'Speed',
			'Reverse direction',
			'Pause on hover',
			'Show pause button',
			'Slides on screen',
		].forEach( ( label ) => expect( labels ).toContain( label ) );
		[
			'Transition speed',
			'Play automatically',
			'Show countdown',
			'Slow zoom',
			'Show arrows',
			'Show position indicator',
			'Loop',
			// The arrow and indicator style panels go with the controls they style.
			'Arrow color',
			'Current slide color',
		].forEach( ( label ) => expect( labels ).not.toContain( label ) );
	} );

	it( 'is a slide-effect option', async () => {
		await setup( { effect: 'fade', marquee: true } );
		const labels = hintLabels();

		expect( labels ).not.toContain( 'Speed' );
		expect( labels ).toContain( 'Arrow color' );
	} );
} );

describe( 'Edit timings', () => {
	it( 'shows a stored speed as its preset', async () => {
		await setup( { speed: 600 } );

		expect( radio( 'Slow' )?.getAttribute( 'aria-checked' ) ).toBe( 'true' );
		expect( container.querySelector( '[aria-label="Transition speed in seconds"]' ) ).toBeNull();
	} );

	it( 'opens any other stored speed on Custom, in seconds', async () => {
		await setup( { speed: 450 } );

		expect( radio( 'Custom' )?.getAttribute( 'aria-checked' ) ).toBe( 'true' );
		const range = [ ...container.querySelectorAll( 'input[type=number]' ) ].find(
			( input ) => input.value === '0.45',
		);
		expect( range ).toBeDefined();
	} );

	it( 'writes a preset in milliseconds', async () => {
		const setAttributes = await setup();

		await act( async () => radio( 'Fast' ).click() );

		expect( setAttributes ).toHaveBeenCalledWith( { speed: 200 } );
	} );

	it( 'shows the autoplay delay in seconds', async () => {
		await setup( { autoplayDelay: 2500 } );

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

	it( 'shows every device side by side', async () => {
		await setup();

		expect( field( 'Slides on screen (Mobile)' )?.value ).toBe( '1' );
		expect( field( 'Slides on screen (Tablet)' )?.value ).toBe( '2' );
		expect( field( 'Slides on screen (Desktop)' )?.value ).toBe( '3' );
	} );

	it( 'caps the step on each device at that device’s slides on screen', async () => {
		await setup();

		expect( field( 'Slides to move at a time (Tablet)' )?.getAttribute( 'max' ) ).toBe( '2' );
		expect( field( 'Slides to move at a time (Desktop)' )?.getAttribute( 'max' ) ).toBe( '3' );
	} );

	it( 'previews a device from its name', async () => {
		global.setDeviceType = jest.fn();
		await setup();

		await act( async () =>
			container
				.querySelector( '[aria-label="Preview on Tablet (768px to 1023px)"]' )
				.click(),
		);

		expect( global.setDeviceType ).toHaveBeenCalledWith( 'Tablet' );
	} );

	it( 'marks the device being previewed', async () => {
		global.previewDevice = 'Mobile';
		await setup();

		const previewed = [ ...container.querySelectorAll( '.glidepress-device-row__cell.is-previewed' ) ];
		expect( previewed.length ).toBeGreaterThan( 0 );
		previewed.forEach( ( cell ) =>
			expect( cell.textContent ).toContain( 'Mobile' ),
		);
	} );

	it( 'falls back to its own state where there is no preview device', async () => {
		global.noPreviewDevice = true;
		await setup();

		await act( async () =>
			container
				.querySelector( '[aria-label="Preview on Mobile (below 768px)"]' )
				.click(),
		);

		expect(
			container.querySelector( '.glidepress-device-row__cell.is-previewed' )
				.textContent,
		).toContain( 'Mobile' );
	} );

	it( 'shows one field while every device shares a value', async () => {
		const setAttributes = await setup( {
			spaceBetweenMobile: 24,
			spaceBetweenTablet: 24,
			spaceBetweenDesktop: 24,
		} );

		expect( field( 'Space between (px) (Tablet)' ) ).toBeUndefined();
		const shared = field( 'Space between (px)' );
		expect( shared?.value ).toBe( '24' );

		await act( async () => {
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

	it( 'splits a shared value per device on request', async () => {
		await setup( {
			spaceBetweenMobile: 24,
			spaceBetweenTablet: 24,
			spaceBetweenDesktop: 24,
		} );
		const split = [ ...container.querySelectorAll( 'button' ) ].find(
			( button ) =>
				button.textContent === 'Set per device' &&
				button.closest( '.glidepress-device-row' ).textContent.includes( 'Space between' ),
		);

		await act( async () => split.click() );

		expect( field( 'Space between (px) (Tablet)' )?.value ).toBe( '24' );
	} );

	it( 'joins differing devices on the previewed device’s value', async () => {
		const setAttributes = await setup();
		const join = [ ...container.querySelectorAll( 'button' ) ].find(
			( button ) =>
				button.textContent === 'Same on every device' &&
				button.closest( '.glidepress-device-row' ).textContent.includes( 'Space between' ),
		);

		await act( async () => join.click() );

		expect( setAttributes ).toHaveBeenCalledWith( {
			spaceBetweenMobile: 40,
			spaceBetweenTablet: 40,
			spaceBetweenDesktop: 40,
		} );
	} );

	it( 'shows a saved height no unit control can show as text', async () => {
		await setup( { minHeightDesktop: 'calc(50vh + 2rem)' } );

		expect( field( 'Minimum height (Desktop)' )?.value ).toBe( 'calc(50vh + 2rem)' );
	} );

	it( 'shows arrows and the indicator per device as rows of device buttons', async () => {
		const setAttributes = await setup( { hideArrowsTablet: true } );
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

		await act( async () => arrowsRow.querySelector( '[aria-label="Tablet"]' ).click() );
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

	it( 'asks for a second slide', async () => {
		global.innerBlocks = [ slide( 'One' ) ];
		await setup();

		expect( container.querySelector( '.glidepress-slider-check' )?.textContent ).toContain(
			'Add another slide',
		);
	} );

	it( 'lets a warning be dismissed for this slider', async () => {
		global.innerBlocks = [ slide( 'One' ) ];
		const setAttributes = await setup();
		const close = container.querySelector(
			'.glidepress-slider-check .components-notice__dismiss',
		);

		await act( async () => close.click() );

		expect( setAttributes ).toHaveBeenCalledWith( { dismissedChecks: [ 'few-slides' ] } );
	} );

	it( 'hides dismissed warnings and offers them back', async () => {
		global.innerBlocks = [ slide( 'One' ) ];
		const setAttributes = await setup( { dismissedChecks: [ 'few-slides' ] } );
		const check = container.querySelector( '.glidepress-slider-check' );

		expect( check.textContent ).not.toContain( 'Add another slide' );
		const restore = [ ...check.querySelectorAll( 'button' ) ].find(
			( button ) => button.textContent === 'Show 1 dismissed warning',
		);
		await act( async () => restore.click() );

		expect( setAttributes ).toHaveBeenCalledWith( { dismissedChecks: undefined } );
	} );

	it( 'keeps an error on screen', async () => {
		global.innerBlocks = [ slide( 'One' ), slide( 'Two' ) ];
		await setup( { autoplayShowPauseButton: false, dismissedChecks: [ 'pause-button' ] } );
		const check = container.querySelector( '.glidepress-slider-check' );

		expect( check.textContent ).toContain( 'pause button' );
		expect( check.querySelector( '.components-notice__dismiss' ) ).toBeNull();
	} );

	it( 'says nothing when all is well', async () => {
		global.innerBlocks = [ slide( 'One' ), slide( 'Two' ) ];
		await setup();

		expect( container.querySelector( '.glidepress-slider-check' ) ).toBeNull();
	} );

	it( 'fixes a missing pause button in one click', async () => {
		global.innerBlocks = [ slide( 'One' ), slide( 'Two' ) ];
		const setAttributes = await setup( { autoplayShowPauseButton: false } );
		const fix = [ ...container.querySelectorAll( '.glidepress-slider-check button' ) ].find(
			( button ) => button.textContent === 'Show pause button',
		);

		await act( async () => fix.click() );

		expect( setAttributes ).toHaveBeenCalledWith( { autoplayShowPauseButton: true } );
	} );

	it( 'slows autoplay too fast to read in one click', async () => {
		global.innerBlocks = [ slide( 'One' ), slide( 'Two' ) ];
		const setAttributes = await setup( { autoplayDelay: 1500 } );
		const fix = [ ...container.querySelectorAll( '.glidepress-slider-check button' ) ].find(
			( button ) => button.textContent === 'Use 5 seconds',
		);

		await act( async () => fix.click() );

		expect( setAttributes ).toHaveBeenCalledWith( { autoplayDelay: 5000 } );
	} );
} );

describe( 'first-run tip', () => {
	afterEach( async () => {
		delete global.showTip;
		delete global.setPreference;
	} );

	it( 'shows until dismissed, then remembers it for the user', async () => {
		global.showTip = true;
		global.setPreference = jest.fn();
		await setup();
		const tip = container.querySelector( '.glidepress-first-run' );
		expect( tip?.textContent ).toContain( 'Three steps to a slider' );

		await act( async () => tip.querySelector( 'button' ).click() );

		expect( global.setPreference ).toHaveBeenCalledWith(
			'glidepress-slider',
			'firstRunTipDismissed',
			true,
		);
	} );

	it( 'stays away once dismissed', async () => {
		global.setPreference = jest.fn();
		await setup();
		expect( container.querySelector( '.glidepress-first-run' ) ).toBeNull();
	} );
} );

describe( 'copy and paste settings', () => {
	afterEach( async () => {
		delete global.copiedSettings;
		delete global.setPreference;
	} );
	const item = ( text ) =>
		[ ...container.querySelectorAll( '[data-settings-menu] button' ) ].find(
			( button ) => button.textContent === text,
		);

	it( 'copies every setting but the name into the user’s preferences', async () => {
		global.setPreference = jest.fn();
		await setup( { arrows: false } );

		expect( item( 'Paste slider settings' ).getAttribute( 'aria-disabled' ) ).toBe( 'true' );
		await act( async () => item( 'Copy slider settings' ).click() );

		const [ [ scope, key, copied ] ] = global.setPreference.mock.calls;
		expect( [ scope, key ] ).toEqual( [ 'glidepress-slider', 'copiedSettings' ] );
		expect( copied.arrows ).toBe( false );
		expect( copied ).not.toHaveProperty( 'ariaLabel' );
	} );

	it( 'pastes only settings it knows', async () => {
		global.setPreference = jest.fn();
		global.copiedSettings = { arrows: false, ariaLabel: 'Other', bogus: 1 };
		const setAttributes = await setup();

		await act( async () => item( 'Paste slider settings' ).click() );

		expect( setAttributes ).toHaveBeenCalledWith( { arrows: false } );
	} );
} );

describe( 'Reset all settings', () => {
	it( 'resets on a second click, keeping the name', async () => {
		const setAttributes = await setup( { arrows: false } );
		const reset = () =>
			[ ...container.querySelectorAll( '.glidepress-reset-settings button' ) ][ 0 ];

		await act( async () => reset().click() );
		expect( setAttributes ).not.toHaveBeenCalled();
		expect( reset().textContent ).toBe( 'Click again to reset' );

		await act( async () => reset().click() );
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

	afterEach( async () => {
		Object.keys( PANELS ).forEach( ( name ) =>
			removeAllFilters( `glidepress-slider.inspector.${ name }` ),
		);
		removeAllFilters( 'glidepress-slider.options.effect' );
	} );

	it.each( Object.entries( PANELS ) )(
		'renders the %s slot in %s',
		async ( name, title ) => {
			addFilter( `glidepress-slider.inspector.${ name }`, 'test/extra', ( items, props ) => [
				...items,
				<p key="x" data-extra>{ props.device }</p>,
			] );
			await setup();

			const extra = container.querySelector( '[data-extra]' );
			expect( extra?.textContent ).toBe( 'Desktop' );
			expect(
				extra
					.closest( '.components-panel__body' )
					.querySelector( '.components-panel__body-title' ).textContent,
			).toBe( title );
		},
	);

	it( 'shows a panel only an extension fills', async () => {
		addFilter( 'glidepress-slider.inspector.navigation', 'test/extra', () => [
			<p key="x" data-extra>extra</p>,
		] );
		await setup( { marquee: true, thumbnails: false, arrows: false, pagination: false } );

		expect( container.querySelector( '[data-extra]' ) ).not.toBeNull();
	} );

	it( 'extends a select and keeps a saved value it lacks', async () => {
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

	it( 'offers the media placeholder while the slider is untouched', async () => {
		global.innerBlocks = [
			block( 'glidepress/slide', {}, [ block( 'core/image' ) ] ),
		];
		await setup();

		expect( container.querySelector( '[data-media-placeholder]' ) ).not.toBeNull();
		expect( container.textContent ).toContain( 'Start with empty slides' );
	} );

	it( 'pages through the slides and reports where it is', async () => {
		global.innerBlocks = Array.from( { length: 5 }, () =>
			block( 'glidepress/slide', { style: { color: { background: '#000' } } } ),
		);
		await setup( { slidesPerViewDesktop: 2 } );
		const position = () =>
			container.querySelector( '.glidepress-slider-editor__position' ).textContent;

		expect( position() ).toBe( 'Slides 1–2 of 5' );
		await act( async () => container.querySelector( '[aria-label="Next slide"]' ).click() );
		expect( position() ).toBe( 'Slides 2–3 of 5' );
		// Four positions for five slides two at a time.
		expect( container.querySelectorAll( '.glidepress-slider-editor__dot' ) ).toHaveLength( 4 );
	} );

	it( 'reports the slides on screen around a centred one', async () => {
		global.innerBlocks = Array.from( { length: 6 }, () =>
			block( 'glidepress/slide', { style: { color: { background: '#000' } } } ),
		);
		await setup( { slidesPerViewDesktop: 3, centeredSlides: true } );
		const position = () =>
			container.querySelector( '.glidepress-slider-editor__position' ).textContent;

		// Slide 1 in the middle leaves nothing before it.
		expect( position() ).toBe( 'Slides 1–2 of 6' );
		await act( async () => container.querySelector( '[aria-label="Next slide"]' ).click() );
		expect( position() ).toBe( 'Slides 1–3 of 6' );
	} );

	describe( 'mirrors what publishes', () => {
		const slides = () =>
			Array.from( { length: 4 }, () =>
				block( 'glidepress/slide', { style: { color: { background: '#000' } } } ),
			);
		const has = ( selector ) => container.querySelector( selector ) !== null;

		it( 'draws no arrows or dots the slider does not publish, and pages from the bar', async () => {
			global.innerBlocks = slides();
			await setup( { arrows: false, pagination: false } );

			expect( has( '.glidepress-slider-editor__arrow' ) ).toBe( false );
			expect( has( '.glidepress-slider-editor__pagination' ) ).toBe( false );
			expect( has( '[aria-label="Show later slides"]' ) ).toBe( true );
		} );

		it( 'hides them on the device being previewed', async () => {
			global.innerBlocks = slides();
			await setup( { hideArrowsDesktop: true, hidePaginationDesktop: true } );

			expect( has( '.glidepress-slider-editor__arrow' ) ).toBe( false );
			expect( has( '.glidepress-slider-editor__pagination' ) ).toBe( false );
		} );

		it( 'draws the indicator style and placement', async () => {
			global.innerBlocks = slides();
			await setup( { paginationType: 'fraction', paginationPlacement: 'below' } );

			const fraction = container.querySelector(
				'.glidepress-slider-editor > .glidepress-slider-editor__pagination--fraction',
			);
			expect( fraction?.textContent ).toBe( '1 / 2' );
		} );

		it( 'draws a progress bar inside the slides', async () => {
			global.innerBlocks = slides();
			await setup( { paginationType: 'progressbar', paginationPlacement: 'below' } );

			expect(
				has( '.glidepress-slider-editor__stage > .glidepress-slider-editor__pagination--progressbar' ),
			).toBe( true );
		} );

		it( 'draws the pause button with autoplay, and always for a ticker', async () => {
			global.innerBlocks = slides();
			await setup( { autoplay: false } );
			expect( has( '.glidepress-slider-editor__pause' ) ).toBe( false );
			await act( async () => root.unmount() );
			container.remove();

			await setup( { autoplay: true } );
			expect( has( '.glidepress-slider-editor__pause' ) ).toBe( true );
			await act( async () => root.unmount() );
			container.remove();

			await setup( { autoplay: false, marquee: true } );
			expect( has( '.glidepress-slider-editor__pause' ) ).toBe( true );
			expect( has( '.glidepress-slider-editor__arrow' ) ).toBe( false );
		} );

		it( 'names the dot and thumbnail rows for screen readers', async () => {
			global.innerBlocks = slides();
			await setup( { thumbnails: true } );

			expect( container.querySelector( '[role="group"][aria-label="Slide positions"]' ) ).not.toBeNull();
			expect( container.querySelector( '[role="group"][aria-label="Slide thumbnails"]' ) ).not.toBeNull();
		} );

		it( 'draws thumbnails, peek and the minimum height', async () => {
			global.innerBlocks = slides();
			await setup( { thumbnails: true, overflow: true, minHeightMobile: '300px' } );

			expect( container.querySelectorAll( '.glidepress-slider-editor__thumb' ) ).toHaveLength( 4 );
			const frame = container.querySelector( '.glidepress-slider-editor' );
			expect( frame.classList ).toContain( 'glidepress-slider-editor--overflow' );
			expect( frame.classList ).toContain( 'glidepress-slider-editor--thumbnails' );
			expect( frame.style.getPropertyValue( '--gp-editor-min-height' ) ).toBe( '300px' );
			expect( container.querySelector( 'style' )?.textContent ).toContain( 'opacity: 0.7' );
		} );
	} );

	it( 'sets one content position on every slide, Query Slides template included', async () => {
		global.innerBlocks = [
			block( 'glidepress/slide', { contentPosition: 'top left', style: {} } ),
			block( 'glidepress/query', {}, [ block( 'glidepress/slide' ) ] ),
		];
		await setup();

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

	it( 'is true for the slides inserting a slider creates', async () => {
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

	it( 'is false for an empty slider', async () => {
		expect( isUntouchedSlider( [] ) ).toBe( false );
	} );
} );
