/**
 * Where a selected slide sits in its slider, and the way out: "Slide 2 of 5",
 * the slides either side, and the slider's own settings. Selecting is all it
 * does, so it changes nothing that is saved.
 */
import { __, sprintf } from '@wordpress/i18n';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { Button } from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';

const SLIDER = 'glidepress/slider';
const OVERLAY = 'glidepress/overlay';

/**
 * @param {Object} props
 * @param {string} props.clientId The slide.
 * @return {Element|null} The navigator, or nothing outside a slider's own track.
 */
export default function SlideNavigator( { clientId } ) {
	const { sliderId, siblings } = useSelect(
		( select ) => {
			const editor = select( blockEditorStore );
			const parent = editor.getBlockRootClientId( clientId );
			if ( ! parent || editor.getBlockName( parent ) !== SLIDER ) {
				return {};
			}
			return {
				sliderId: parent,
				siblings: editor
					.getBlockOrder( parent )
					.filter( ( id ) => editor.getBlockName( id ) !== OVERLAY ),
			};
		},
		[ clientId ],
	);
	const { selectBlock } = useDispatch( blockEditorStore ) ?? {};

	if ( ! sliderId ) {
		return null;
	}
	const index = siblings.indexOf( clientId );

	return (
		<div className="glidepress-slide-nav">
			<Button
				size="compact"
				icon="arrow-left-alt2"
				label={ __( 'Previous slide', 'glidepress-slider' ) }
				disabled={ index <= 0 }
				accessibleWhenDisabled
				onClick={ () => selectBlock( siblings[ index - 1 ] ) }
			/>
			<span className="glidepress-slide-nav__position">
				{ sprintf(
					/* translators: 1: slide number, 2: number of slides */
					__( 'Slide %1$d of %2$d', 'glidepress-slider' ),
					index + 1,
					siblings.length,
				) }
			</span>
			<Button
				size="compact"
				icon="arrow-right-alt2"
				label={ __( 'Next slide', 'glidepress-slider' ) }
				disabled={ index >= siblings.length - 1 }
				accessibleWhenDisabled
				onClick={ () => selectBlock( siblings[ index + 1 ] ) }
			/>
			<Button
				className="glidepress-slide-nav__slider"
				variant="link"
				onClick={ () => selectBlock( sliderId ) }
			>
				{ __( 'Slider settings', 'glidepress-slider' ) }
			</Button>
		</div>
	);
}
