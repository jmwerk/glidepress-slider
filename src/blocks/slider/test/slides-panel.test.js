/* eslint-disable-next-line import/no-extraneous-dependencies --
   `act` has no @wordpress/element re-export; see edit.test.js. */
import { act } from 'react';
import { createRoot } from '@wordpress/element';

global.IS_REACT_ACT_ENVIRONMENT = true;

import SlidesPanel, { slideText } from '../slides-panel';

jest.mock( '@wordpress/block-editor', () => ( {
	MediaUpload: () => null,
	MediaUploadCheck: ( { children } ) => <>{ children }</>,
} ) );

const block = ( name, attributes = {}, innerBlocks = [], clientId = name ) => ( {
	name,
	attributes,
	innerBlocks,
	clientId,
} );

describe( 'slideText', () => {
	it( 'takes the first words, without markup, however deep', () => {
		const slide = block( 'glidepress/slide', {}, [
			block( 'core/image', { url: 'a.jpg' } ),
			block( 'core/group', {}, [
				block( 'core/heading', { content: '<strong>Big</strong>  sale' } ),
			] ),
		] );
		expect( slideText( slide ) ).toBe( 'Big sale' );
	} );

	it( 'skips empty text', () => {
		const slide = block( 'glidepress/slide', {}, [
			block( 'core/paragraph', { content: '' } ),
			block( 'core/paragraph', { content: 'Second' } ),
		] );
		expect( slideText( slide ) ).toBe( 'Second' );
	} );
} );

describe( 'SlidesPanel', () => {
	let container;
	let root;

	const render = ( props ) => {
		container = document.createElement( 'div' );
		document.body.append( container );
		root = createRoot( container );
		act( () => root.render( <SlidesPanel { ...props } /> ) );
	};

	afterEach( () => {
		act( () => root.unmount() );
		container.remove();
	} );

	const track = [
		block( 'glidepress/slide', {}, [ block( 'core/paragraph', { content: 'One' } ) ], 'a' ),
		block( 'glidepress/slide', {}, [ block( 'core/paragraph', { content: 'Two' } ) ], 'b' ),
		block( 'glidepress/slide', {}, [], 'c' ),
	];

	it( 'lists every slide, marking those on the canvas and the selected one', () => {
		const actions = { select: jest.fn(), add: jest.fn() };
		render( { track, offset: 1, perView: 2, selected: 'b', actions } );

		const items = container.querySelectorAll( '.glidepress-slides__item' );
		expect( items ).toHaveLength( 3 );
		expect( items[ 0 ].textContent ).toContain( 'Slide 1' );
		expect( items[ 0 ].textContent ).toContain( 'One' );
		expect( [ ...items ].map( ( item ) => item.classList.contains( 'is-on-screen' ) ) ).toEqual(
			[ false, true, true ],
		);
		expect( items[ 1 ].classList ).toContain( 'is-selected' );
	} );

	it( 'selects a slide and adds one', () => {
		const actions = { select: jest.fn(), add: jest.fn() };
		render( { track, offset: 0, perView: 1, selected: null, actions } );

		act( () => container.querySelectorAll( '.glidepress-slides__select' )[ 2 ].click() );
		expect( actions.select ).toHaveBeenCalledWith( 'c' );

		const add = [ ...container.querySelectorAll( 'button' ) ].find(
			( button ) => button.textContent === 'Add slide',
		);
		act( () => add.click() );
		expect( actions.add ).toHaveBeenCalled();
	} );

	it( 'names a Query Slides block for what it is', () => {
		render( {
			track: [ block( 'glidepress/query', {}, [], 'q' ) ],
			offset: 0,
			perView: 1,
			selected: null,
			actions: {},
		} );
		expect( container.textContent ).toContain( 'Posts' );
		expect( container.textContent ).toContain( 'One slide per post' );
	} );
} );
