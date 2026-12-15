/**
 * Markup as WordPress's kses left it before includes/Kses.php existed.
 *
 * Saving runs the post of a user without `unfiltered_html` through kses, which
 * used to drop the arrows' `<svg>`, `aria-roledescription` and any inline style
 * declaration holding `rgba()`. Those sliders and slides no longer match their
 * save and open as invalid. A deprecation whose save is the current one put
 * through the same losses matches them again, and the next save writes the
 * full markup back. Shared with the slide bundle, so it holds no strings.
 */

import { Children, cloneElement, isValidElement } from '@wordpress/element';

/**
 * The functions safecss_filter_attr() lets through, one level of nesting deep.
 */
const ALLOWED_FUNCTIONS =
	/\b(?:var|calc|min|max|minmax|clamp|repeat|url|(?:repeating-)?(?:linear|radial|conic)-gradient)\((?:[^()]|\([^()]*\))*\)/g;

/**
 * @param {unknown} value An inline style value.
 * @return {boolean} Whether core's kses kept the declaration.
 */
export function keptByKses( value ) {
	return ! /[\\(&=}]|\/\*/.test(
		String( value ).replace( ALLOWED_FUNCTIONS, '' ),
	);
}

/**
 * @param {unknown} element A saved element tree.
 * @return {unknown} The tree without what kses removed.
 */
function strip( element ) {
	if ( ! isValidElement( element ) ) {
		return element;
	}
	if ( element.type === 'svg' ) {
		return null;
	}

	const { props } = element;
	const changes = {};

	if ( 'aria-roledescription' in props ) {
		changes[ 'aria-roledescription' ] = undefined;
	}
	if ( props.style ) {
		const style = Object.fromEntries(
			Object.entries( props.style ).filter( ( [ , value ] ) =>
				keptByKses( value ),
			),
		);
		changes.style = Object.keys( style ).length ? style : undefined;
	}
	if ( props.children !== undefined ) {
		changes.children = Children.map( props.children, strip );
	}

	return cloneElement( element, changes );
}

/**
 * @param {(props: Object) => Element} Save A block's save component.
 * @return {(props: Object) => Element} That save, as kses used to leave it.
 */
export function ksesStripped( Save ) {
	return ( props ) => strip( Save( props ) );
}
