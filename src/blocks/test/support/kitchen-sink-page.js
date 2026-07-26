/**
 * Composes the "Slider Kitchen Sink" page from the fixture corpus.
 *
 * Lives here rather than in `bin/kitchen-sink.cjs` so the page the dev site
 * seeds is built by code the test suite also runs — the point of the exercise
 * being that no markup is written by hand anywhere.
 */

import { createBlock } from '@wordpress/blocks';

import { buildSlider } from './build-blocks';
import { FIXTURES, slideBackground } from './fixtures';

const INTRO =
	'Every slider configuration on one page. Generated from the same fixtures the serialization tests use — edit src/blocks/test/fixtures.js, not this page.';

/**
 * Build the page's block tree.
 *
 * Fixtures without a `heading` are test-only edge cases — an attribute
 * combination that has to serialize a particular way — and would be noise on a
 * page meant for looking at, so they are left off it.
 *
 * @return {Object[]} Top-level blocks, in page order.
 */
export function buildKitchenSinkBlocks() {
	const blocks = [
		createBlock( 'core/heading', {
			content: 'Slider Kitchen Sink',
			level: 2,
		} ),
		createBlock( 'core/paragraph', { content: INTRO } ),
	];

	for ( const fixture of FIXTURES ) {
		if ( ! fixture.heading ) {
			continue;
		}

		blocks.push(
			createBlock( 'core/heading', {
				content: fixture.heading,
				level: 2,
			} ),
		);

		if ( fixture.notes ) {
			blocks.push(
				createBlock( 'core/paragraph', { content: fixture.notes } ),
			);
		}

		blocks.push( buildSlider( fixture, slideBackground ) );
	}

	return blocks;
}
