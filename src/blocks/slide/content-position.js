/**
 * Content position, mirroring core/cover's control: a value like
 * 'top left' / 'center center' / 'bottom right', stored verbatim so the
 * matrix control can round-trip it, and translated to a single class for
 * the stylesheet. Unset (the common case) emits nothing at all, leaving
 * slides that never touch the control byte-identical to before.
 *
 * @param {string} [contentPosition] Attribute value.
 * @return {string|false} Class name, or false when unset.
 */
export function getContentPositionClassName( contentPosition ) {
	if ( ! contentPosition ) {
		return false;
	}
	return `glidepress-slide--position-${ contentPosition.replace(
		' ',
		'-',
	) }`;
}
