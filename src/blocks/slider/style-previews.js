/**
 * The Styles tab's previews of the arrows and the position indicator, drawn
 * with the chosen size, rounding and colours. Purely visual: no strings.
 */
import { ARROW_PATHS } from './canvas';

// Checkerboard backdrop so both light and dark colors stay visible.
const PREVIEW_STYLE = {
	display: 'flex',
	alignItems: 'center',
	justifyContent: 'center',
	gap: '12px',
	padding: '16px',
	marginBottom: '16px',
	borderRadius: '4px',
	border: '1px solid #ddd',
	background:
		'repeating-conic-gradient(#e8e8e8 0% 25%, #f8f8f8 0% 50%) 0 0 / 16px 16px',
};

// A mini slider showing where the arrows land for the chosen placement, and
// what they look like (size, radius, colour). Placement is the setting that
// most needs seeing, and drawing the arrows styled lets this double as the
// appearance preview. A grey bar stands in for the slide's content: under the
// arrows for 'overlay', pushed clear for 'inset', filling a narrowed slide for
// 'gutter'.
export function ArrowPreview( { placement, size, radius, color, background } ) {
	const isGutter = placement === 'gutter';
	const isInset = placement === 'inset';

	// The room a 'gutter' arrow reserves beside the slides, and the distance an
	// 'inset' slide's content is pushed in: the button plus a little breathing
	// space, echoing the stylesheet's --gp-arrow-clearance.
	const clearance = size + 12;

	const arrowStyle = {
		position: 'absolute',
		top: '50%',
		transform: 'translateY(-50%)',
		zIndex: 2,
		display: 'inline-flex',
		alignItems: 'center',
		justifyContent: 'center',
		width: `${ size }px`,
		height: `${ size }px`,
		borderRadius: `${ radius }%`,
		background,
		color,
	};

	const svgStyle = {
		width: '55%',
		height: '55%',
		fill: 'currentColor',
		display: 'block',
	};

	return (
		<div style={ { ...PREVIEW_STYLE, display: 'block' } } aria-hidden="true">
			<div
				style={ {
					position: 'relative',
					display: 'flex',
					alignItems: 'center',
					minHeight: `${ size + 8 }px`,
				} }
			>
				<span
					style={ {
						...arrowStyle,
						insetInlineStart: isGutter ? '0' : '4px',
					} }
				>
					<svg
						viewBox="0 0 24 24"
						xmlns="http://www.w3.org/2000/svg"
						focusable="false"
						style={ svgStyle }
					>
						<path d={ ARROW_PATHS.prev } />
					</svg>
				</span>

				<div
					style={ {
						flex: '1 1 auto',
						height: `${ size }px`,
						borderRadius: '4px',
						background: '#dfe4ec',
						overflow: 'hidden',
						display: 'flex',
						alignItems: 'center',
						marginInline: isGutter ? `${ clearance }px` : 0,
					} }
				>
					<div
						style={ {
							flex: '1 1 auto',
							height: '8px',
							borderRadius: '4px',
							background: '#9aa7ba',
							marginInline: isInset ? `${ clearance }px` : '8px',
						} }
					/>
				</div>

				<span
					style={ {
						...arrowStyle,
						insetInlineEnd: isGutter ? '0' : '4px',
					} }
				>
					<svg
						viewBox="0 0 24 24"
						xmlns="http://www.w3.org/2000/svg"
						focusable="false"
						style={ svgStyle }
					>
						<path d={ ARROW_PATHS.next } />
					</svg>
				</span>
			</div>
		</div>
	);
}

// Mirrors the three frontend pagination types so the sidebar preview matches
// what publishes: dots, a "1 / N" fraction, or a part-filled progress bar.
export function PaginationPreview( { type, size, color, colorInactive, count } ) {
	if ( type === 'fraction' ) {
		return (
			<div style={ PREVIEW_STYLE } aria-hidden="true">
				<span style={ { fontSize: '16px', fontWeight: 600 } }>
					<span style={ { color } }>1</span>
					<span style={ { color: colorInactive } }>
						{ ` / ${ count }` }
					</span>
				</span>
			</div>
		);
	}

	if ( type === 'progressbar' ) {
		return (
			<div style={ PREVIEW_STYLE } aria-hidden="true">
				<span
					style={ {
						position: 'relative',
						width: '80%',
						height: '4px',
						borderRadius: '2px',
						overflow: 'hidden',
						background: colorInactive,
					} }
				>
					<span
						style={ {
							position: 'absolute',
							inset: 0,
							width: `${ 100 / Math.max( count, 1 ) }%`,
							background: color,
						} }
					/>
				</span>
			</div>
		);
	}

	return (
		<div style={ { ...PREVIEW_STYLE, gap: '6px' } } aria-hidden="true">
			{ Array.from( { length: count }, ( _, i ) => (
				<span
					key={ i }
					style={ {
						display: 'block',
						width: `${ size }px`,
						height: `${ size }px`,
						borderRadius: '50%',
						background: i === 0 ? color : colorInactive,
						transform: i === 0 ? 'scale(1.25)' : undefined,
					} }
				/>
			) ) }
		</div>
	);
}
