/**
 * The slide sidebar: one Slide panel in Settings, dividers in Styles, the link
 * and its options in the toolbar popover, and Match image chosen for a slide's
 * first background image, never for one it opened with.
 */
import { act } from 'react';
import { createRoot } from '@wordpress/element';

import Edit from '../edit';

jest.mock( '@wordpress/block-editor', () => ( {
	BlockControls: ( { children } ) => <div data-toolbar>{ children }</div>,
	InspectorControls: ( { children, group = 'settings' } ) => (
		<div data-inspector-group={ group }>{ children }</div>
	),
	ColorPalette: () => <div />,
	MediaUpload: ( { render } ) => render( { open: global.openMedia ?? ( () => {} ) } ),
	MediaUploadCheck: ( { children } ) => <>{ children }</>,
	store: 'core/block-editor',
	useBlockProps: ( props ) => props,
	useInnerBlocksProps: ( props ) => ( { ...props, children: null } ),
	__experimentalBlockAlignmentMatrixControl: () => <div />,
	__experimentalBlockPatternsList: () => <div />,
	__experimentalLinkControl: () => <div data-link-control />,
} ) );

jest.mock( '@wordpress/data', () => {
	const actual = jest.requireActual( '@wordpress/data' );
	const select = () => ( {
		getEntityRecord: () => null,
		getDeviceType: () => 'Desktop',
		getBlocks: () => [ {} ],
		getBlockParentsByBlockName: ( _id, name ) =>
			name === 'glidepress/query' && global.isQueryTemplate ? [ 'q' ] : [],
		getBlockTypes: () => [],
		getBlockRootClientId: () => ( global.inSlider ? 'slider' : 'post' ),
		getBlockName: ( id ) =>
			( { slider: 'glidepress/slider', overlay: 'glidepress/overlay' }[ id ] ??
			'glidepress/slide' ),
		getBlockOrder: () => [ 'a', 'overlay', 'slide', 'c' ],
	} );
	return new Proxy( actual, {
		get: ( target, prop ) => {
			if ( prop === 'useSelect' ) {
				return ( fn ) => fn( select );
			}
			if ( prop === 'useDispatch' ) {
				return () => ( {
					__unstableMarkNextChangeAsNotPersistent: jest.fn(),
					selectBlock: global.selectBlock,
				} );
			}
			return target[ prop ];
		},
	} );
} );

global.IS_REACT_ACT_ENVIRONMENT = true;
global.ResizeObserver = class {
	observe() {}
	unobserve() {}
	disconnect() {}
};

const ATTRIBUTES = {
	slideHeight: '',
	matchBackgroundHeight: false,
	contentPosition: '',
	linkUrl: '',
	linkOpensInNewTab: false,
	linkLabel: '',
	linkToPost: false,
	hideOnMobile: false,
	hideOnTablet: false,
	hideOnDesktop: false,
};
const withImage = { style: { background: { backgroundImage: { url: 'https://example.test/a.jpg' } } } };

let container;
let root;
let setAttributes;

const render = ( attributes ) =>
	act( async () =>
		root.render(
			<Edit
				attributes={ { ...ATTRIBUTES, ...attributes } }
				setAttributes={ setAttributes }
				clientId="slide"
			/>,
		),
	);

beforeEach( async () => {
	setAttributes = jest.fn();
	container = document.createElement( 'div' );
	document.body.appendChild( container );
	root = createRoot( container );
} );

afterEach( async () => {
	await act( async () => root.unmount() );
	container.remove();
	delete global.isQueryTemplate;
	delete global.inSlider;
	delete global.selectBlock;
} );

const button = ( text ) =>
	[ ...container.querySelectorAll( 'button' ) ].find(
		( el ) => el.textContent === text || el.getAttribute( 'aria-label' ) === text,
	);

const panelTitles = ( group ) =>
	[
		...container.querySelectorAll(
			`[data-inspector-group="${ group }"] .components-panel__body-title`,
		),
	].map( ( el ) => el.textContent );

describe( 'slide sidebar', () => {
	it( 'has one Slide panel in Settings and the dividers in Styles', async () => {
		await render();

		expect( panelTitles( 'settings' ) ).toEqual( [ 'Slide' ] );
		expect( panelTitles( 'styles' ) ).toEqual( [ 'Shape dividers' ] );
		expect( container.textContent ).toContain( 'Hide this slide' );
	} );

	it( 'keeps the link options in the toolbar popover', async () => {
		global.isQueryTemplate = true;
		await render( { linkUrl: 'https://example.test' } );
		expect( container.textContent ).not.toContain( 'Link name' );

		// Async: the Popover positions itself a tick later.
		await act( async () =>
			container.querySelector( '[aria-label="Link the slide"]' ).click(),
		);

		expect( document.body.textContent ).toContain( 'Link each slide to its post' );
		expect( document.body.textContent ).toContain( 'Link name' );
		expect( document.querySelector( '[data-link-control]' ) ).not.toBeNull();
	} );

	it( 'drops the address field while each slide links to its post', async () => {
		global.isQueryTemplate = true;
		await render( { linkToPost: true } );

		// Async: the Popover positions itself a tick later.
		await act( async () =>
			container.querySelector( '[aria-label="Link the slide"]' ).click(),
		);

		expect( document.querySelector( '[data-link-control]' ) ).toBeNull();
	} );
} );

describe( 'first background image', () => {
	it( 'sizes the slide to it', async () => {
		await render();
		await render( withImage );

		expect( setAttributes ).toHaveBeenCalledWith( { matchBackgroundHeight: true } );
	} );

	it( 'leaves a slide that opened with one alone', async () => {
		await render( withImage );
		await render( withImage );

		expect( setAttributes ).not.toHaveBeenCalledWith( { matchBackgroundHeight: true } );
	} );

	it( 'keeps a fixed height', async () => {
		await render( { slideHeight: '480px' } );
		await render( { ...withImage, slideHeight: '480px' } );

		expect( setAttributes ).not.toHaveBeenCalledWith( { matchBackgroundHeight: true } );
	} );
} );

describe( 'slide navigator', () => {
	it( 'says where the slide is, past fixed content', async () => {
		global.inSlider = true;
		await render();

		expect( container.textContent ).toContain( 'Slide 2 of 3' );
	} );

	it( 'steps to the slides either side and back to the slider', async () => {
		global.inSlider = true;
		global.selectBlock = jest.fn();
		await render();

		await act( async () => button( 'Previous slide' ).click() );
		await act( async () => button( 'Next slide' ).click() );
		await act( async () => button( 'Slider settings' ).click() );

		expect( global.selectBlock.mock.calls ).toEqual( [ [ 'a' ], [ 'c' ], [ 'slider' ] ] );
	} );

	it( 'stays out of a Query Slides template', async () => {
		await render();

		expect( container.textContent ).not.toContain( 'Slider settings' );
	} );
} );

describe( 'background image', () => {
	it( 'offers to choose one', async () => {
		await render();

		expect( button( 'Choose image' ) ).toBeDefined();
		expect( button( 'Remove' ) ).toBeUndefined();
	} );

	it( 'removes it, keeping the rest of the style', async () => {
		await render( {
			style: {
				color: { text: '#fff' },
				background: { backgroundImage: { url: 'a.jpg' } },
			},
		} );

		await act( async () => button( 'Remove' ).click() );

		expect( setAttributes ).toHaveBeenLastCalledWith( {
			style: { color: { text: '#fff' } },
		} );
	} );
} );
