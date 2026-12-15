/**
 * The slider's frame: the background, border, shadow and padding an author gives
 * the block, drawn around the slides rather than around the whole block.
 *
 * Their block supports skip serialization, so none of it reaches the saved root:
 * on the frontend Render.php prints it onto the viewport (`.swiper`), and here the
 * canvas draws it onto the block list that stands in for that viewport. The root
 * keeps its own room for the thumbnails as bottom padding, and peek measures its
 * breakout from the root, so neither may move.
 *
 * Mirrors Render::frame_style(); keep the two in step.
 */
import { compileCSS } from '@wordpress/style-engine';

const SIDES = [ 'top', 'right', 'bottom', 'left' ];

const preset = ( type, slug ) => `var:preset|${ type }|${ slug }`;

/**
 * The parts of the block's `style` the frame draws, with the preset attributes
 * folded in as preset references.
 *
 * @param {Object} attributes Slider attributes.
 * @return {Object} A style object for the style engine; empty for no frame.
 */
export function frameStyle( attributes ) {
	const { style = {}, backgroundColor, gradient, borderColor } = attributes;
	const frame = {};

	const background = backgroundColor
		? preset( 'color', backgroundColor )
		: style.color?.background;
	const gradientValue = gradient ? preset( 'gradient', gradient ) : style.color?.gradient;

	if ( background || gradientValue ) {
		frame.color = {
			...( background && { background } ),
			...( gradientValue && { gradient: gradientValue } ),
		};
	}

	const border = { ...( style.border ?? {} ) };
	if ( borderColor ) {
		border.color = preset( 'color', borderColor );
	}
	// A width with no style draws nothing; core's editor and frontend both assume solid.
	if ( border.width && ! border.style ) {
		border.style = 'solid';
	}
	SIDES.filter( ( side ) => border[ side ]?.width && ! border[ side ].style ).forEach(
		( side ) => {
			border[ side ] = { ...border[ side ], style: 'solid' };
		},
	);
	if ( Object.keys( border ).length ) {
		frame.border = border;
	}

	if ( style.shadow ) {
		frame.shadow = style.shadow;
	}

	// Block axis only: inline padding inside the clip would show the neighbouring slides.
	const { top, bottom } = style.spacing?.padding ?? {};
	if ( top || bottom ) {
		frame.spacing = {
			padding: { ...( top && { top } ), ...( bottom && { bottom } ) },
		};
	}

	return frame;
}

/**
 * The frame as a stylesheet rule for the canvas.
 *
 * @param {Object} attributes Slider attributes.
 * @param {string} selector   The element standing in for the viewport.
 * @return {string} The rule, or '' for no frame.
 */
export function frameCss( attributes, selector ) {
	const frame = frameStyle( attributes );
	const css = Object.keys( frame ).length ? compileCSS( frame, { selector } ) : '';

	// Values come from post content: one that could close the rule is not a value.
	return /[{}<>]/.test( css.slice( css.indexOf( '{' ) + 1, -1 ) ) ? '' : css;
}
