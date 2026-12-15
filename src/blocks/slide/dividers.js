/**
 * Shape dividers: the shapes includes/Slides.php draws along a slide's edge.
 *
 * Drawn server-side, so saved markup never changes; the editor draws the same
 * paths so the canvas matches. src/blocks/test/php-mirrors.test.js keeps
 * both lists equal.
 */

import { __ } from '@wordpress/i18n';
import { BaseControl, Button } from '@wordpress/components';

/** Paths in a 1200×120 box, filled from the bottom edge up. */
export const DIVIDER_PATHS = {
	wave: 'M0 60C300 120 900 0 1200 60V120H0Z',
	curve: 'M0 120Q600 0 1200 120Z',
	tilt: 'M0 120L1200 0V120Z',
	triangle: 'M0 120L600 20L1200 120Z',
};

export const DIVIDER_OPTIONS = [
	{ label: __( 'None', 'glidepress-slider' ), value: '' },
	{ label: __( 'Wave', 'glidepress-slider' ), value: 'wave' },
	{ label: __( 'Curve', 'glidepress-slider' ), value: 'curve' },
	{ label: __( 'Tilt', 'glidepress-slider' ), value: 'tilt' },
	{ label: __( 'Triangle', 'glidepress-slider' ), value: 'triangle' },
];

/**
 * @param {Object} props
 * @param {string} props.shape   A DIVIDER_PATHS key.
 * @param {string} props.edge    'top' or 'bottom'.
 * @param {string} [props.color]
 * @return {Element|null} The divider, as Slides.php prints it.
 */
export function Divider( { shape, edge, color } ) {
	if ( ! DIVIDER_PATHS[ shape ] ) {
		return null;
	}

	return (
		<svg
			className={ `glidepress-slide__divider glidepress-slide__divider--${ edge }` }
			viewBox="0 0 1200 120"
			preserveAspectRatio="none"
			aria-hidden="true"
			focusable="false"
			style={ color ? { color } : undefined }
		>
			<path d={ DIVIDER_PATHS[ shape ] } fill="currentColor" />
		</svg>
	);
}

/**
 * The shapes as a grid of pressable previews, each drawn with its real path.
 *
 * @param {Object}                props
 * @param {string}                props.label    Visible label.
 * @param {string}                props.value    A DIVIDER_PATHS key, or '' for none.
 * @param {(key: string) => void} props.onChange Given the picked key.
 * @return {Element} The picker.
 */
export function ShapePicker( { label, value, onChange } ) {
	return (
		<BaseControl __nextHasNoMarginBottom className="glidepress-shape-picker">
			<BaseControl.VisualLabel>{ label }</BaseControl.VisualLabel>
			<div
				className="glidepress-shape-picker__options"
				role="radiogroup"
				aria-label={ label }
			>
				{ DIVIDER_OPTIONS.map( ( option ) => (
					<Button
						key={ option.value }
						role="radio"
						aria-checked={ ( value || '' ) === option.value }
						isPressed={ ( value || '' ) === option.value }
						label={ option.label }
						showTooltip
						className="glidepress-shape-picker__option"
						onClick={ () => onChange( option.value ) }
					>
						{ DIVIDER_PATHS[ option.value ] ? (
							<svg
								viewBox="0 0 1200 120"
								preserveAspectRatio="none"
								aria-hidden="true"
								focusable="false"
							>
								<path
									d={ DIVIDER_PATHS[ option.value ] }
									fill="currentColor"
								/>
							</svg>
						) : (
							<span className="glidepress-shape-picker__none">
								{ option.label }
							</span>
						) }
					</Button>
				) ) }
			</div>
		</BaseControl>
	);
}
