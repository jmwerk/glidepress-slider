/**
 * The class for a content position such as 'top left', as the slide's matrix
 * control stores it.
 *
 * @param {string} [contentPosition] Attribute value.
 * @return {string} Class name.
 */
export function getOverlayPositionClassName( contentPosition ) {
	return `glidepress-overlay--position-${ ( contentPosition || 'center center' ).replace(
		' ',
		'-',
	) }`;
}
