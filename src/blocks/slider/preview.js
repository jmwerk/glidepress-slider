/**
 * Live preview of a slider, rendered as the frontend would render it.
 *
 * The canvas shows slides as a static grid: it has to, because the blocks in it
 * must stay selectable and editable, and Swiper's job is to hide all but the
 * active slide. So there is no arrangement of the canvas that answers "what
 * does this actually do when published" — the two are asking for opposite
 * markup.
 *
 * This answers it by not using the canvas at all. The block is serialised
 * through the real `save.js`, rendered by the server as the published page
 * renders it (`includes/Preview.php`: translations, the config filter, shape
 * dividers, slide links, Query Slides' posts), dropped into a same-origin
 * iframe alongside the real frontend stylesheets, and handed to the real
 * `view.js` — the published markup, the published CSS, the published runtime.
 * Nothing here reimplements any of it, so nothing here can drift from it.
 *
 * The iframe is what makes that safe rather than merely accurate. Swiper
 * rewrites the DOM it is given (loop clones, inline transforms, duplicated
 * slides); run over the canvas it would be rewriting nodes React owns and the
 * block editor's own listeners would swallow every drag and arrow press before
 * Swiper saw them. Inside a frame, the runtime gets a document to itself.
 */

import apiFetch from '@wordpress/api-fetch';
import { __ } from '@wordpress/i18n';
import { serialize } from '@wordpress/blocks';
import { useSelect } from '@wordpress/data';
import { useEffect, useRef, useState } from '@wordpress/element';

/**
 * Frontend asset locations, published by `Plugin::enqueue_preview_data()`.
 *
 * Read through a getter rather than captured at module scope so the tests can
 * install their own, and so a missing global degrades to "no assets" instead of
 * throwing on import.
 *
 * @return {Object} The preview asset descriptor, or an empty one.
 */
function previewAssets() {
	return window.glidepressSliderPreview ?? {};
}

/**
 * Sidebar edits arrive one `RangeControl` step at a time, and each one changes
 * the serialised markup, which reloads the frame. Coalesce a drag into one
 * rebuild rather than thirty.
 *
 * @type {number}
 */
const REBUILD_DELAY = 300;

/**
 * Assemble the document the preview frame renders.
 *
 * Kept a pure string builder, separate from the component, because it holds the
 * part worth asserting on: that the frontend stylesheets go in, in the order
 * the frontend loads them, and that the block's own markup is passed through
 * untouched.
 *
 * The runtime is deliberately *not* included here. It is appended after load
 * instead — see `startRuntime()` — because its translated strings have to be on
 * the frame's window before it evaluates, and a `<script>` written into the
 * source has no point at which that could have been arranged.
 *
 * @param {string} markup Serialised block markup.
 * @param {Object} assets Frontend asset descriptor.
 * @return {string} A complete HTML document.
 */
export function buildPreviewDocument( markup, assets ) {
	const styles = ( assets.styles ?? [] )
		.map( ( asset ) =>
			asset.href
				? `<link rel="stylesheet" href="${ asset.href }">`
				: `<style>${ asset.css ?? '' }</style>`,
		)
		.join( '' );

	// `dir` and `lang` carry the site's own values: the slider's RTL styles key
	// off direction, and reading them from the frame's root is what the
	// stylesheet already does on the frontend.
	return [
		'<!DOCTYPE html>',
		// `data-glidepress-preview` marks this as a document worth starting.
		// A frame is `about:blank` until its source loads, and that blank
		// document is also "complete" — see `startWhenReady()`, which has to
		// tell the two apart.
		`<html lang="${ assets.lang ?? '' }" dir="${
			assets.isRtl ? 'rtl' : 'ltr'
		}" data-glidepress-preview>`,
		'<head>',
		'<meta charset="utf-8">',
		assets.baseUrl ? `<base href="${ assets.baseUrl }">` : '',
		styles,
		// The frame is sized to its content, so its own scrollbar would be a
		// second one inside the editor's. The margin reset is the one thing
		// here that is not a frontend style: a real page's body margin comes
		// from the theme, and this frame is not a page.
		'<style>html,body{margin:0;padding:0;overflow-x:hidden}</style>',
		'</head>',
		`<body class="glidepress-preview-body">${ markup }</body>`,
		'</html>',
	].join( '' );
}

/**
 * Keep the preview on the slider: links and forms inside it do nothing.
 *
 * The frame's links resolve against the site (see the `<base>` above), so a
 * click on a Button block or a whole-slide link would otherwise load that page
 * inside the frame, in place of the slider, until the preview is rebuilt. The
 * slider's own controls are `<button>` elements, not links, so the arrows,
 * dots, thumbnails and pause button keep working.
 *
 * @param {Document} doc The preview frame's document.
 */
export function keepNavigationInPlace( doc ) {
	doc.addEventListener(
		'click',
		( event ) => {
			if ( event.target?.closest?.( 'a[href], area[href]' ) ) {
				event.preventDefault();
			}
		},
		true,
	);
	doc.addEventListener( 'submit', ( event ) => event.preventDefault(), true );
}

/**
 * Evaluate the frontend runtime inside the frame.
 *
 * On the frontend `view.js` reads its translated strings from an inline script
 * PHP prints ahead of it (see strings.js). The frame gets no such script, so
 * the same strings, published with the other preview assets, are set on its
 * window first — otherwise the pause button and ARIA labels would come out in
 * English whatever locale the editor is in.
 *
 * @param {Window} frameWindow     The preview frame's window.
 * @param {Object} assets          Frontend asset descriptor.
 * @param {string} assets.view     URL of the built view script.
 * @param {Object} assets.strings  The runtime's translated strings.
 * @param {Object} assets.features URL of each opt-in feature script view.js may load.
 */
function startRuntime( frameWindow, { view: src, strings, features } ) {
	if ( ! src ) {
		return;
	}

	frameWindow.glidepressSliderStrings = strings;
	frameWindow.glidepressSliderFeatureUrls = features;

	const script = frameWindow.document.createElement( 'script' );
	script.src = src;
	frameWindow.document.head.appendChild( script );
}

/**
 * Keep the frame's height matched to the slider inside it.
 *
 * A slider's height is not knowable up front — it follows its slides, the
 * theme's typography and the width the frame happens to have — and it changes
 * under the preview as Swiper lays out, as images decode and as the editor's
 * device toggle narrows the canvas. So it is measured continuously rather than
 * once.
 *
 * The observer is the frame's own, not the editor's: observing across documents
 * reports boxes in the wrong viewport, and this one dies with the frame it
 * belongs to.
 *
 * @param {HTMLIFrameElement} frame The preview frame.
 * @return {() => void} Teardown.
 */
function trackFrameHeight( frame ) {
	const frameWindow = frame.contentWindow;
	const doc = frameWindow?.document;

	if ( ! doc || typeof frameWindow.ResizeObserver !== 'function' ) {
		return () => {};
	}

	const resize = () => {
		// The body, not the root element. A root element's scrollHeight is
		// floored at the viewport it is in, so measuring it can only ever
		// report the frame's current height back to itself once the content is
		// shorter than that — and since the frame starts at a placeholder
		// height, a slider shorter than the placeholder would hold it there
		// permanently. The body has no such floor and reports the content in
		// both directions. Its margin is zeroed in the document source, so it
		// is flush with what it holds.
		const height = doc.body.scrollHeight;

		// Growing the frame grows its viewport, which can change what it
		// measures next; without a deadband a slider sized in viewport units
		// would drive that round in a loop for as long as it was on screen.
		if ( Math.abs( height - frame.clientHeight ) > 1 ) {
			frame.style.height = `${ height }px`;
		}
	};

	const observer = new frameWindow.ResizeObserver( resize );

	// Both boxes, because either can be the one that moves. While the content
	// is taller than the frame, the root element is pinned to the viewport and
	// only the body grows; once the frame has caught up, it is the root that
	// tracks the content. Observing only the root stalls at the first size that
	// overflows — which, starting from the placeholder height, is every slider.
	observer.observe( doc.documentElement );
	observer.observe( doc.body );
	resize();

	return () => observer.disconnect();
}

/**
 * The preview frame.
 *
 * @param {Object} props
 * @param {string} props.clientId Block being previewed.
 * @return {Element} The frame.
 */
export default function SliderPreview( { clientId } ) {
	const frameRef = useRef( null );

	// The published bytes for this block, deprecations and all — `serialize()`
	// is the same call the editor makes when saving the post.
	const markup = useSelect(
		( select ) => {
			const block = select( 'core/block-editor' ).getBlock( clientId );

			return block ? serialize( block ) : '';
		},
		[ clientId ],
	);

	// Outside a post (widgets, templates) the server checks edit_posts instead.
	const postId = useSelect( ( select ) => {
		const id = select( 'core/editor' )?.getCurrentPostId?.();

		return Number.isInteger( id ) ? id : 0;
	}, [] );

	const [ settledMarkup, setSettledMarkup ] = useState( markup );

	useEffect( () => {
		const timer = setTimeout(
			() => setSettledMarkup( markup ),
			REBUILD_DELAY,
		);

		return () => clearTimeout( timer );
	}, [ markup ] );

	// The page as the server renders it. Until the first answer the frame stays
	// blank; after that each answer replaces the last, so an edit never flashes
	// an empty frame. A failed request falls back to the saved markup.
	const [ html, setHtml ] = useState( null );

	useEffect( () => {
		const controller = new window.AbortController();

		apiFetch( {
			path: '/glidepress/v1/preview',
			method: 'POST',
			data: { markup: settledMarkup, postId },
			signal: controller.signal,
		} )
			.then( ( response ) => setHtml( response?.html ?? settledMarkup ) )
			.catch( ( error ) => {
				if ( error?.name !== 'AbortError' ) {
					setHtml( settledMarkup );
				}
			} );

		return () => controller.abort();
	}, [ settledMarkup, postId ] );

	const assets = previewAssets();
	const source = html === null ? null : buildPreviewDocument( html, assets );

	// Runs on every rebuild: changing `srcDoc` reloads the frame, which throws
	// away the previous document along with its runtime and its observer, so
	// each new document needs both fitted afresh.
	//
	// Waiting on the `load` event alone loses the race. Effects run after
	// paint, and a `srcDoc` document — no network involved — is routinely
	// finished before that, so the listener goes on after the only event it
	// was waiting for. The frame then sat at its placeholder height with no
	// runtime in it. So the document is checked directly as well, and the two
	// paths are made idempotent by marking the document once started: whichever
	// gets there first wins and the other returns.
	useEffect( () => {
		const frame = frameRef.current;

		if ( ! frame || source === null ) {
			return undefined;
		}

		let stopTracking = () => {};

		const startWhenReady = () => {
			const doc = frame.contentDocument;

			// `about:blank` is "complete" too, and on first mount it is what
			// is there; the attribute is what says this is the built document
			// rather than the placeholder one preceding it.
			if (
				! doc?.documentElement?.hasAttribute( 'data-glidepress-preview' )
			) {
				return;
			}

			// Set on the document, so it is discarded with it: the next
			// rebuild is a different document and starts unmarked.
			if ( doc.documentElement.dataset.glidepressPreviewStarted ) {
				return;
			}

			doc.documentElement.dataset.glidepressPreviewStarted = 'true';

			keepNavigationInPlace( doc );
			startRuntime( frame.contentWindow, assets );
			stopTracking = trackFrameHeight( frame );
		};

		frame.addEventListener( 'load', startWhenReady );
		startWhenReady();

		return () => {
			frame.removeEventListener( 'load', startWhenReady );
			stopTracking();
		};
		// `assets` is a constant for the life of the page; `source` is what
		// actually re-runs this.
	}, [ source, assets ] );

	if ( ! assets.view ) {
		return (
			<p className="glidepress-slider-preview__error">
				{ __(
					'The live preview needs the plugin’s compiled assets, which are missing. Run npm run build.',
					'glidepress-slider',
				) }
			</p>
		);
	}

	return (
		<iframe
			ref={ frameRef }
			className="glidepress-slider-preview__frame"
			title={ __( 'Slider live preview', 'glidepress-slider' ) }
			srcDoc={ source ?? undefined }
		/>
	);
}
