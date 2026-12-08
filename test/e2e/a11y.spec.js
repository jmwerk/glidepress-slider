/**
 * Automated accessibility sweep of every slider on the kitchen sink.
 *
 * The behavioural specs (keyboard, autoplay, navigation) prove what the
 * slider does; this catches what they never look at — a control without a
 * name, an ARIA attribute on the wrong role, a colour pair below contrast —
 * across every configuration in the shared fixture corpus at once. It scans
 * the sliders only, not the theme around them, whose findings are not ours to
 * fix and would change with every WordPress release.
 *
 * Known violations are listed in KNOWN, each scoped to the elements that
 * break the rule, so the rule still guards everything else. That list is
 * meant to shrink: the sweep exists to stop new violations, not to certify
 * the old ones.
 */

const AxeBuilder = require( '@axe-core/playwright' ).default;
const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider } = require( './support/helpers' );

const SCOPE = '.glidepress-slider';

const TAGS = [ 'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa' ];

/**
 * Violations accepted: the rule still runs, minus `exclude`. Each is a known
 * defect with its issue, or a false positive with the test that disproves it.
 *
 * @type {{ rule: string, exclude: string, issue?: number, reason: string }[]}
 */
const KNOWN = [
	{
		rule: 'target-size',
		exclude: '.glidepress-slider:has(.glidepress-slide--linked) .swiper-pagination-bullet',
		reason:
			'axe measures the 8px dot, not its 24px ::after hit area, so the whole-slide link under it ' +
			'counts as a neighbour. "bullets take clicks across a 24px target" below proves the real area.',
	},
];

/**
 * @param {import('axe-core').Result[]} violations
 * @return {string[]} One line per offending node, readable in a test failure.
 */
function summarise( violations ) {
	return violations.flatMap( ( violation ) =>
		violation.nodes.map(
			( node ) =>
				`${ violation.id } (${ violation.impact }): ${ node.target.join(
					' ',
				) } — ${ node.failureSummary.replace( /\s+/g, ' ' ) }`,
		),
	);
}

/**
 * Every rule but the known ones over the sliders, then each known rule alone
 * with its offenders left out — axe can only exclude elements from a whole run.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<import('axe-core').Result[]>} Violations not accepted in KNOWN.
 */
async function scan( page ) {
	const runs = [
		new AxeBuilder( { page } )
			.include( SCOPE )
			.withTags( TAGS )
			.disableRules( KNOWN.map( ( known ) => known.rule ) ),
		...KNOWN.map( ( known ) =>
			new AxeBuilder( { page } )
				.include( SCOPE )
				.exclude( known.exclude )
				.withRules( [ known.rule ] ),
		),
	];

	const violations = [];
	for ( const run of runs ) {
		violations.push( ...( await run.analyze() ).violations );
	}

	return violations;
}

for ( const [ device, viewport ] of [
	[ 'desktop', { width: 1280, height: 900 } ],
	[ 'mobile', { width: 390, height: 844 } ],
] ) {
	test( `sliders have no axe violations on ${ device }`, async ( {
		page,
	} ) => {
		await page.setViewportSize( viewport );
		await gotoKitchenSink( page );

		expect( summarise( await scan( page ) ) ).toEqual( [] );
	} );
}

test( 'bullets take clicks across a 24px target', async ( { page } ) => {
	await gotoKitchenSink( page );

	// A linked slide is the hard case: anything the bullet misses opens the link.
	const linked = slider( page, 'Linked slides' );
	await linked.scrollIntoViewIfNeeded();

	const hits = await linked.evaluate( ( root ) => {
		const bullet = root.querySelector(
			'.swiper-pagination-bullet:not(.swiper-pagination-bullet-active)',
		);
		const box = bullet.getBoundingClientRect();
		const x = box.left + ( box.width / 2 );
		const y = box.top + ( box.height / 2 );

		return [
			[ 11, 0 ],
			[ -11, 0 ],
			[ 0, 11 ],
			[ 0, -11 ],
			[ 8, 8 ],
		].map(
			( [ dx, dy ] ) => document.elementFromPoint( x + dx, y + dy ) === bullet,
		);
	} );

	expect( hits ).toEqual( [ true, true, true, true, true ] );
} );
