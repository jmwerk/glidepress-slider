/**
 * jsdom globals the core blocks expect but jsdom does not provide.
 *
 * `core/image`'s edit module reaches for TextEncoder at import time, which is a
 * Node builtin that jsdom leaves off `window`. Registering the real core blocks
 * (rather than stand-ins) is what keeps the generated kitchen-sink markup
 * byte-identical to what core itself would save, so the polyfill is cheaper
 * than the fidelity it buys.
 */

const { TextDecoder, TextEncoder } = require( 'node:util' );

if ( typeof global.TextEncoder === 'undefined' ) {
	global.TextEncoder = TextEncoder;
}

if ( typeof global.TextDecoder === 'undefined' ) {
	global.TextDecoder = TextDecoder;
}
