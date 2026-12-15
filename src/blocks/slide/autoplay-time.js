/**
 * A slide's own autoplay time. Stored as `autoplayDelay` in ms, 0 meaning the
 * slider's; Slides.php prints it as `data-swiper-autoplay`, which Swiper reads
 * off the active slide, so the saved markup never changes.
 */
import { __, sprintf } from '@wordpress/i18n';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { RangeControl, ToggleControl } from '@wordpress/components';
import { useSelect } from '@wordpress/data';

import { RANGES } from '../slider/schema';
import { TICKER, sliderTypeOf } from '../slider/slider-type';
import { secondsRange, toMs, toSeconds } from '../slider/units';

/**
 * Whether a slider moves on by itself one slide at a time, the only case a
 * slide's own time means anything: a ticker never stops on a slide.
 *
 * @param {?Object} slider Slider attributes.
 * @return {boolean} Whether its slides can have a time of their own.
 */
export const takesSlideTimes = ( slider ) =>
	!! slider?.autoplay && sliderTypeOf( slider ) !== TICKER;

/**
 * @param {Object}                  props
 * @param {string}                  props.clientId The slide.
 * @param {number}                  props.value    Its `autoplayDelay`.
 * @param {(delay: number) => void} props.onChange Given the new `autoplayDelay`.
 * @return {?Element} The control, or nothing when the slider does not autoplay.
 */
export default function AutoplayTime( { clientId, value, onChange } ) {
	// The nearest slider: a Query Slides template's is two levels up.
	const slider = useSelect(
		( select ) => {
			const { getBlockAttributes, getBlockParentsByBlockName } =
				select( blockEditorStore );
			const parents = getBlockParentsByBlockName( clientId, 'glidepress/slider' );

			return parents.length ? getBlockAttributes( parents.at( -1 ) ) : null;
		},
		[ clientId ],
	);

	if ( ! takesSlideTimes( slider ) ) {
		return null;
	}

	const sliderDelay = slider.autoplayDelay ?? RANGES.autoplayDelay.default;
	const isOwn = value > 0;

	return (
		<>
			<ToggleControl
				__nextHasNoMarginBottom
				label={ __( 'Own autoplay time', 'glidepress-slider' ) }
				help={
					isOwn
						? __(
							'How long this slide stays before the next one.',
							'glidepress-slider',
						)
						: sprintf(
							/* translators: %s: number of seconds. */
							__(
								'Stays as long as the other slides: %s seconds.',
								'glidepress-slider',
							),
							toSeconds( sliderDelay ),
						)
				}
				checked={ isOwn }
				onChange={ ( on ) => onChange( on ? sliderDelay : 0 ) }
			/>
			{ isOwn && (
				<RangeControl
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					label={ __( 'Seconds on screen', 'glidepress-slider' ) }
					{ ...secondsRange( 'autoplayDelay' ) }
					value={ toSeconds( value ) }
					onChange={ ( seconds ) =>
						onChange( toMs( seconds, 'autoplayDelay' ) )
					}
				/>
			) }
		</>
	);
}
