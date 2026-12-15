/**
 * Named sets of slider settings, applied in one go: a theme's, from the
 * `glidepress_slider_presets` PHP filter, and the author's own, kept in their
 * preferences as copied settings are. Nothing is stored on the site.
 */
import { __, sprintf } from '@wordpress/i18n';
import { Button, Modal, TextControl } from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { useState } from '@wordpress/element';

import metadata from './block.json';
import { correct } from './corrections';

// A preset sets how a slider looks and behaves, never what it is called.
const EXCLUDED = [ 'ariaLabel' ];

const TYPES = {
	boolean: ( value ) => typeof value === 'boolean',
	number: ( value ) => typeof value === 'number' && Number.isFinite( value ),
	integer: ( value ) => Number.isInteger( value ),
	string: ( value ) => typeof value === 'string',
};

/**
 * The slider attributes a preset may set: ones this version knows, of the type
 * block.json declares. A theme's or an older copy's strays are dropped.
 *
 * @param {unknown} raw A preset's attributes.
 * @return {Object} Attributes to apply.
 */
export function presetAttributes( raw ) {
	if ( ! raw || typeof raw !== 'object' || Array.isArray( raw ) ) {
		return {};
	}

	return Object.fromEntries(
		Object.entries( raw ).filter( ( [ name, value ] ) => {
			const declared = metadata.attributes[ name ];
			return (
				declared &&
				! EXCLUDED.includes( name ) &&
				Boolean( TYPES[ declared.type ]?.( value ) )
			);
		} ),
	);
}

/**
 * What applying a preset changes, with every setting it implies (see correct()).
 *
 * @param {Object} preset     A preset, with `attributes`.
 * @param {Object} attributes The slider's attributes now.
 * @return {Object} Attribute changes.
 */
export function presetChange( preset, attributes ) {
	return correct( presetAttributes( preset?.attributes ), attributes );
}

/**
 * Presets as a list of `{ title, attributes }`, dropping anything malformed.
 *
 * @param {unknown} list Presets from the theme or the author's preferences.
 * @return {Object[]} Usable presets.
 */
export function validPresets( list ) {
	return ( Array.isArray( list ) ? list : [] ).filter(
		( preset ) =>
			preset &&
			typeof preset.title === 'string' &&
			preset.title.trim() !== '' &&
			Object.keys( presetAttributes( preset.attributes ) ).length > 0,
	);
}

/**
 * The author's presets with one saved under `title`, replacing any of that name.
 *
 * @param {Object[]} mine       The author's presets.
 * @param {string}   title      The new preset's name.
 * @param {Object}   attributes The slider's attributes.
 * @return {Object[]} The new list.
 */
export function withPreset( mine, title, attributes ) {
	const name = title.trim();
	return [
		...mine.filter( ( preset ) => preset.title !== name ),
		{ title: name, attributes: presetAttributes( attributes ) },
	];
}

/**
 * The theme's presets and the author's, and saving and removing the author's.
 *
 * @return {Object} theme, mine, available, save( title, attributes ), remove( title ),
 *                  applied( title ).
 */
export function usePresets() {
	const mine = useSelect(
		( select ) =>
			validPresets( select( 'core/preferences' )?.get?.( 'glidepress-slider', 'presets' ) ),
		[],
	);
	const { set: setPreference } = useDispatch( 'core/preferences' ) ?? {};
	const { createSuccessNotice } = useDispatch( 'core/notices' ) ?? {};

	const store = ( list ) => setPreference( 'glidepress-slider', 'presets', list );

	return {
		theme: validPresets( globalThis.glidepressSliderPresets ),
		mine,
		available: !! setPreference,
		save( title, attributes ) {
			store( withPreset( mine, title, attributes ) );
			createSuccessNotice?.( __( 'Preset saved.', 'glidepress-slider' ), {
				type: 'snackbar',
			} );
		},
		remove( title ) {
			store( mine.filter( ( preset ) => preset.title !== title ) );
		},
		applied( title ) {
			createSuccessNotice?.(
				/* translators: %s: preset name */
				sprintf( __( 'Preset “%s” applied.', 'glidepress-slider' ), title ),
				{ type: 'snackbar' },
			);
		},
	};
}

/**
 * Saving the slider's settings under a name, or managing the author's presets.
 *
 * @param {Object}     props
 * @param {Object}     props.presets    From usePresets().
 * @param {Object}     props.attributes The slider's attributes.
 * @param {boolean}    [props.manage]   Only list the author's presets, to remove them.
 * @param {() => void} props.onClose    Closes the dialog.
 * @return {Element} The dialog.
 */
export function PresetsModal( { presets, attributes, manage = false, onClose } ) {
	const [ title, setTitle ] = useState( '' );
	const replaces = presets.mine.some( ( preset ) => preset.title === title.trim() );

	return (
		<Modal
			title={
				manage
					? __( 'Your presets', 'glidepress-slider' )
					: __( 'Save as a preset', 'glidepress-slider' )
			}
			onRequestClose={ onClose }
		>
			{ manage ? (
				<PresetList presets={ presets } />
			) : (
				<form
					onSubmit={ ( event ) => {
						event.preventDefault();
						presets.save( title, attributes );
						onClose();
					} }
				>
					<TextControl
						__next40pxDefaultSize
						__nextHasNoMarginBottom
						label={ __( 'Preset name', 'glidepress-slider' ) }
						help={
							replaces
								? __( 'Replaces your preset of that name.', 'glidepress-slider' )
								: __(
									'Saved for you, in every post. The slider’s name is not included.',
									'glidepress-slider',
								)
						}
						value={ title }
						onChange={ setTitle }
					/>
					<Button
						variant="primary"
						type="submit"
						disabled={ title.trim() === '' }
						style={ { marginTop: 16 } }
					>
						{ __( 'Save preset', 'glidepress-slider' ) }
					</Button>
				</form>
			) }
		</Modal>
	);
}

/**
 * The author's presets, each with a way to remove it.
 *
 * @param {Object} props
 * @param {Object} props.presets From usePresets().
 * @return {Element} The list.
 */
function PresetList( { presets } ) {
	if ( presets.mine.length === 0 ) {
		return <p>{ __( 'You have no presets of your own.', 'glidepress-slider' ) }</p>;
	}

	return (
		<ul>
			{ presets.mine.map( ( preset ) => (
				<li key={ preset.title }>
					{ preset.title }{ ' ' }
					<Button
						variant="link"
						isDestructive
						label={ sprintf(
							/* translators: %s: preset name */
							__( 'Remove %s', 'glidepress-slider' ),
							preset.title,
						) }
						onClick={ () => presets.remove( preset.title ) }
					>
						{ __( 'Remove', 'glidepress-slider' ) }
					</Button>
				</li>
			) ) }
		</ul>
	);
}
