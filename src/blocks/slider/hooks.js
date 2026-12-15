/**
 * The slider editor's stateful pieces, each a hook so Edit reads as layout:
 * the preview device, copy and paste of settings, slides from media, and the
 * canvas's paging.
 */
import { __ } from '@wordpress/i18n';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useEffect, useRef, useState } from '@wordpress/element';
import { useDispatch, useRegistry, useSelect } from '@wordpress/data';

import { canvasOffset, revealOffset, stepOffset } from './canvas';
import { DEFAULTS } from './inspector';
import { slidesFromMedia, unplacedMedia } from './media-slides';
import { useMarkNotPersistent } from './wp';

/**
 * The editor's preview device and a setter that switches it, so the Responsive
 * panel and the canvas always show the same tier. Where there is no preview
 * device (the widgets editor) the tier is local state instead.
 *
 * @return {[string, (device: string) => void]} Device and its setter.
 */
export function useDevice() {
	const [ local, setLocal ] = useState( 'Desktop' );
	const editorDevice = useSelect(
		( select ) => select( 'core/editor' )?.getDeviceType?.(),
		[],
	);
	const { setDeviceType } = useDispatch( 'core/editor' ) ?? {};

	return [ editorDevice ?? local, setDeviceType ?? setLocal ];
}

// A slider's own, never copied: its name, and the checks dismissed for its content.
const OWN = [ 'ariaLabel', 'dismissedChecks' ];

/**
 * Settings copied from one slider, for pasting onto another in any post.
 * Kept in the user's preferences: no clipboard permission, and it survives
 * moving between posts. The slider's name is its own, so it never travels.
 *
 * @param {Object}                    attributes The slider's attributes.
 * @param {(changes: Object) => void} update     The corrected setter.
 * @return {{available: boolean, copied: ?Object, copy: () => void, paste: () => void}} The clipboard.
 */
export function useSettingsClipboard( attributes, update ) {
	const copied = useSelect(
		( select ) =>
			select( 'core/preferences' )?.get?.( 'glidepress-slider', 'copiedSettings' ),
		[],
	);
	const { set: setPreference } = useDispatch( 'core/preferences' ) ?? {};
	const { createSuccessNotice } = useDispatch( 'core/notices' ) ?? {};

	const copy = () => {
		setPreference(
			'glidepress-slider',
			'copiedSettings',
			Object.fromEntries(
				Object.keys( DEFAULTS )
					.filter( ( name ) => ! OWN.includes( name ) )
					.map( ( name ) => [ name, attributes[ name ] ] ),
			),
		);
		createSuccessNotice?.( __( 'Slider settings copied.', 'glidepress-slider' ), {
			type: 'snackbar',
		} );
	};
	const paste = () => {
		// Only attributes this version knows, so an older copy cannot add strays.
		update(
			Object.fromEntries(
				Object.entries( copied ).filter(
					( [ name ] ) => name in DEFAULTS && ! OWN.includes( name ),
				),
			),
		);
		createSuccessNotice?.( __( 'Slider settings pasted.', 'glidepress-slider' ), {
			type: 'snackbar',
		} );
	};

	return { available: !! setPreference, copied, copy, paste };
}

/**
 * @typedef {Object} MediaSlides
 * @property {(media: Object|Object[]) => void} addSlidesFromMedia Picked images become slides.
 * @property {(media: Object|Object[]) => void} placeMedia         Uploaded files take their place.
 * @property {boolean}                          isUploading        Whether an upload is running.
 * @property {(uploading: boolean) => void}     setIsUploading     Marks an upload as running.
 */

/**
 * Images turned into slides: picked from the library, or uploaded through the
 * placeholder. Either replaces an untouched slider's template slides.
 *
 * @param {string}  clientId  The slider.
 * @param {boolean} untouched Whether it still holds only its template slides.
 * @return {MediaSlides} The handlers.
 */
export function useMediaSlides( clientId, untouched ) {
	const registry = useRegistry();
	const { insertBlocks, replaceInnerBlocks } = useDispatch( blockEditorStore );
	const markNotPersistent = useMarkNotPersistent();

	// Picked images replace an untouched slider's template slides, else join the end.
	const addSlidesFromMedia = ( media ) => {
		const picked = slidesFromMedia( media );

		if ( picked.length === 0 ) {
			return;
		}

		if ( untouched ) {
			replaceInnerBlocks( clientId, picked );
		} else {
			insertBlocks( picked, undefined, clientId );
		}
	};

	// The placeholder's media. An upload reports back on every step — the list
	// so far, or file by file — with previews that carry no attachment id yet.
	// So each finished file becomes one slide, once, in the list's order, and
	// the whole upload is one undo step.
	const placed = useRef( new Map() );
	const [ isUploading, setIsUploading ] = useState( false );
	const placeMedia = ( media ) => {
		const { getBlock, getBlockOrder } = registry.select( blockEditorStore );
		const items = ( Array.isArray( media ) ? media : [ media ] ).filter(
			( item ) => item?.id,
		);
		setIsUploading( items.length === 0 );

		const live = ( id ) => {
			const slideId = placed.current.get( id );
			return slideId && getBlock( slideId ) ? slideId : null;
		};
		let first = ! [ ...placed.current.keys() ].some( live );
		let replace = first && untouched;

		unplacedMedia( items, live ).forEach( ( { item, before } ) => {
			const [ slide ] = slidesFromMedia( item );
			if ( ! slide ) {
				return;
			}
			if ( ! first ) {
				markNotPersistent();
			}
			if ( replace ) {
				replaceInnerBlocks( clientId, [ slide ] );
				replace = false;
			} else {
				const order = getBlockOrder( clientId );
				insertBlocks(
					[ slide ],
					before ? order.indexOf( live( before ) ) : order.length,
					clientId,
					false,
				);
			}
			placed.current.set( item.id, slide.clientId );
			first = false;
		} );
	};

	return { addSlidesFromMedia, placeMedia, isUploading, setIsUploading };
}

/**
 * Which slides the canvas shows, and paging through them. Selecting a slide,
 * or anything in one — on the canvas, in List View, a slide just added —
 * brings it into view; paging with a slide selected moves the selection along,
 * so the sidebar keeps showing the settings of the slide on screen.
 *
 * @param {Object}                     options
 * @param {Object[]}                   options.track         Track items.
 * @param {number}                     options.perView       Slides on screen.
 * @param {boolean}                    options.loop          Whether paging wraps.
 * @param {?string}                    options.selectedChild The selected track item, if any.
 * @param {(clientId: string) => void} options.selectBlock   Selects a block.
 * @return {Object} offset, positions, trackIds, goTo, step, canPrev, canNext.
 */
export function useCanvasPaging( { track, perView, loop, selectedChild, selectBlock } ) {
	const [ current, setCurrent ] = useState( 0 );
	const offset = canvasOffset( current, track.length, perView );
	const positions = canvasOffset( Infinity, track.length, perView ) + 1;
	const trackIds = track.map( ( block ) => block.clientId );
	const selectedIndex = trackIds.indexOf( selectedChild );

	useEffect( () => {
		if ( selectedIndex !== -1 ) {
			setCurrent( ( was ) =>
				revealOffset(
					selectedIndex,
					canvasOffset( was, trackIds.length, perView ),
					perView,
				),
			);
		}
	}, [ selectedIndex ] ); // eslint-disable-line react-hooks/exhaustive-deps

	const goTo = ( position ) => {
		setCurrent( position );
		if ( selectedIndex !== -1 && trackIds[ position ] ) {
			selectBlock( trackIds[ position ] );
		}
	};
	const stepTo = ( direction ) =>
		stepOffset( offset, direction, track.length, perView, loop );

	return {
		offset,
		positions,
		trackIds,
		goTo,
		step: ( direction ) => goTo( stepTo( direction ) ),
		canPrev: stepTo( -1 ) !== offset,
		canNext: stepTo( 1 ) !== offset,
	};
}
