/**
 * The website's illustrations: things that slide.
 *
 * Flat shapes in the site's own colours (the `--ink`, `--coral`… properties in
 * site.css). The hero's four move with `--p`, where their slide is: 1 as it enters
 * on the right, 0 at rest, -1 once gone. Decorative, so hidden from screen readers.
 */

const svg = ( name, viewBox, body ) =>
	`<svg class="art art--${ name }" viewBox="${ viewBox }" aria-hidden="true" focusable="false">${ body }</svg>`;

/** Beads of the abacus, one list of x positions per rod: the first sits at 46 or 100, the rest 14 apart. */
const BEADS = [ [ 46, 60, 74, 142 ], [ 46, 114, 128, 142 ], [ 46, 60, 128, 142 ] ];
const BEAD_FILLS = [ 'coral', 'white', 'ink' ];

const ART = {
	trombone: svg( 'trombone', '0 0 1000 700', `
		<g transform="rotate(-11 480 380)">
			<g fill="none" stroke="var(--ink)" stroke-width="16" stroke-linecap="round">
				<path d="M330 352H740M330 462H740"/>
			</g>
			<g class="move" fill="none">
				<path d="M470 352H820a55 55 0 0 1 0 110H470" stroke="var(--coral)" stroke-width="34" stroke-linecap="round"/>
				<path d="M540 352V462" stroke="var(--ink)" stroke-width="18"/>
				<circle cx="875" cy="407" r="13" fill="var(--ink)"/>
			</g>
			<path d="M372 352V462" stroke="var(--ink)" stroke-width="18"/>
			<path d="M600 205H212a73 73 0 0 0 0 147H350" fill="none" stroke="var(--coral)" stroke-width="34"/>
			<path d="M196 262v33" stroke="var(--ink)" stroke-width="20" stroke-linecap="round"/>
			<path d="M430 188C590 184 690 150 752 62V348C690 260 590 226 430 222Z" fill="var(--coral)"/>
			<ellipse cx="752" cy="205" rx="36" ry="146" fill="var(--ink)"/>
			<path d="M300 440l34 12v20l-34 12z" fill="var(--ink)"/>
		</g>
		<g fill="var(--ink)"><g class="note" opacity="0"><ellipse cx="800" cy="150" rx="19" ry="14" transform="rotate(-20 800 150)"/><path d="M816 146V76c6 20 30 22 28 46" fill="none" stroke="var(--ink)" stroke-width="8" stroke-linecap="round"/></g><g class="note" opacity="0"><ellipse cx="830" cy="190" rx="19" ry="14" transform="rotate(-20 830 190)"/><path d="M846 186V116c6 20 30 22 28 46" fill="none" stroke="var(--ink)" stroke-width="8" stroke-linecap="round"/></g><g class="note" opacity="0"><ellipse cx="790" cy="120" rx="19" ry="14" transform="rotate(-20 790 120)"/><path d="M806 116V46c6 20 30 22 28 46" fill="none" stroke="var(--ink)" stroke-width="8" stroke-linecap="round"/></g><g class="note" opacity="0"><ellipse cx="820" cy="170" rx="19" ry="14" transform="rotate(-20 820 170)"/><path d="M836 166V96c6 20 30 22 28 46" fill="none" stroke="var(--ink)" stroke-width="8" stroke-linecap="round"/></g></g>` ),

	penguin: svg( 'penguin', '0 0 1000 700', `
		<g stroke="var(--pool)" stroke-width="10" stroke-linecap="round">
			<path d="M40 640H330M410 662H560M720 640H960"/>
		</g>
		<g class="move">
			<path d="M238 520l-92-44 22 58-30 46 104-18z" fill="var(--marigold)"/>
			<path d="M196 548C210 420 420 372 610 404C720 422 770 500 742 560C716 604 300 612 196 548Z" fill="var(--ink)"/>
			<path d="M256 568C400 500 640 496 746 548C746 612 330 618 256 568Z" fill="var(--white)"/>
			<circle cx="716" cy="408" r="98" fill="var(--ink)"/>
			<path d="M722 356C782 340 822 392 806 440C790 486 728 484 712 440C702 410 700 366 722 356Z" fill="var(--white)"/>
			<path d="M796 396C850 392 884 406 900 424C872 440 834 446 796 440Z" fill="var(--marigold)"/>
			<path d="M768 396a15 15 0 1 1-30 0" fill="none" stroke="var(--ink)" stroke-width="9" stroke-linecap="round"/>
			<path class="flap" d="M520 452C450 372 350 326 262 330C300 400 400 470 500 500Z" fill="var(--ink)" stroke="var(--pool)" stroke-width="8"/>
			<path d="M622 428C650 480 690 506 742 512L730 550C672 546 614 506 588 446Z" fill="var(--coral)"/>
			<path class="scarf" d="M604 452C540 440 520 396 440 402L452 438C510 440 540 484 600 486Z" fill="var(--coral)"/>
		</g>` ),

	playground: svg( 'playground', '0 0 1000 700', `
		<g fill="none" stroke="var(--ink)" stroke-width="22" stroke-linecap="round">
			<path d="M216 690L262 196M330 690V196M250 330H330M240 430H330M230 530H330M222 620H330"/>
			<path d="M262 208V110a34 34 0 0 1 68 0V208"/>
			<path d="M640 690V520"/>
		</g>
		<path d="M250 222H352C486 222 506 594 760 616H940" fill="none" stroke="var(--white)" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/>
		<path d="M352 190C520 190 530 564 764 584H940" fill="none" stroke="var(--marigold)" stroke-width="20" stroke-linecap="round"/>
		<g class="rider">
			<path d="M-46 -4C-110 4 -120 -60 -84 -92" fill="none" stroke="var(--ink)" stroke-width="18" stroke-linecap="round"/>
			<path d="M-58 4C-64 -70 -36 -112 4 -112C46 -112 62 -60 62 4Z" fill="var(--ink)"/>
			<path d="M50 4H104a14 14 0 0 0 0-28H40Z" fill="var(--ink)"/>
			<path d="M-52 -120L-44 -202L-4 -172H36L78 -202L84 -120C84 -84 50 -66 16 -66C-20 -66 -52 -84 -52 -120Z" fill="var(--ink)"/>
			<circle cx="-6" cy="-128" r="14" fill="var(--white)"/><circle cx="46" cy="-128" r="14" fill="var(--white)"/>
			<circle cx="-2" cy="-126" r="7" fill="var(--ink)"/><circle cx="50" cy="-126" r="7" fill="var(--ink)"/>
			<path d="M12 -106h18l-9 11z" fill="var(--pink)"/>
			<ellipse cx="21" cy="-84" rx="9" ry="6" fill="var(--pink)"/>
		</g>` ),

	curling: svg( 'curling', '0 0 1000 700', `
		<ellipse cx="560" cy="616" rx="430" ry="78" fill="var(--pool)"/>
		<ellipse cx="560" cy="616" rx="290" ry="52" fill="var(--white)"/>
		<ellipse cx="560" cy="616" rx="160" ry="28" fill="var(--coral)"/>
		<g class="move">
			<ellipse cx="560" cy="612" rx="196" ry="20" fill="var(--ink)" opacity=".25"/>
			<path d="M372 470C372 412 430 396 560 396S748 412 748 470V536C748 594 690 610 560 610S372 594 372 536Z" fill="var(--ink)"/>
			<path d="M372 482C450 500 670 500 748 482V524C670 542 450 542 372 524Z" fill="var(--white)"/>
			<path d="M500 396C500 372 620 372 620 396Z" fill="var(--coral)"/>
			<path d="M560 384V322C560 290 590 282 622 282H724" fill="none" stroke="var(--coral)" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
		</g>` ),

	banana: svg( 'banana', '0 0 200 160', `
		<ellipse cx="102" cy="142" rx="88" ry="9" fill="var(--ink)" opacity=".18"/>
		<g class="peel">
		<path d="M104 40C70 46 58 88 14 104C2 110 6 126 22 126C66 126 98 106 106 72Z" fill="var(--marigold)"/>
		<path d="M98 40C134 44 144 92 186 112C198 119 192 133 178 132C134 128 104 104 98 72Z" fill="var(--marigold)"/>
		<path d="M86 44C68 82 66 118 84 142C92 152 106 150 112 140C126 112 126 76 114 44Z" fill="#ffd376"/>
		<path d="M14 104C2 110 6 126 22 126L30 125C24 118 22 110 24 100ZM186 112C198 119 192 133 178 132L168 131C174 124 178 116 177 107Z" fill="var(--ink)"/>
		<path d="M84 142C92 152 106 150 112 140L116 131C106 136 90 136 79 133Z" fill="var(--ink)"/>
		<path d="M86 46C88 34 84 24 88 12H108C108 26 112 34 114 46C106 54 94 54 86 46Z" fill="var(--marigold)"/>
		<path d="M87 8h22v12H87z" fill="var(--ink)"/>
		<path d="M92 76v18M104 92v14M60 98l12-9M138 96l10 9" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/></g>` ),

	butter: svg( 'butter', '0 0 200 160', `
		<path d="M140 96l50-27" stroke="var(--coral)" stroke-width="15" stroke-linecap="round"/>
		<ellipse cx="84" cy="106" rx="78" ry="38" fill="var(--ink)"/>
		<ellipse cx="84" cy="100" rx="66" ry="28" fill="#3b318f"/>
		<path class="puddle" d="M34 102c4-16 26-8 44-14s50-6 52 12-30 10-44 18-56 4-52-16z" fill="var(--marigold)"/>
		<g class="pat">
		<path d="M58 78l38-14 30 12-36 16z" fill="var(--white)"/>
		<path d="M58 78v16l32 14V92z" fill="#ffe3a1"/><path d="M90 92v16l36-16V76z" fill="#ffd06b"/></g>
		<path d="M62 46c-8-10 8-14 0-26M90 40c-8-10 8-14 0-26" fill="none" stroke="var(--white)" stroke-width="6" stroke-linecap="round"/>` ),

	abacus: svg( 'abacus', '0 0 200 160', `
		<path d="M24 16V148M176 16V148M14 24H186M14 140H186" stroke="var(--ink)" stroke-width="12" stroke-linecap="round"/>
		${ BEADS.map( ( beads, row ) => {
			const y = 50 + ( row * 32 );
			return `<path d="M24 ${ y }H176" stroke="var(--ink)" stroke-width="4"/>` +
				beads.map( ( x, bead ) => `<rect class="bead" data-rod="${ row }" data-bead="${ bead }" data-side="${ x < 90 ? 'left' : 'right' }" x="${ x - 6 }" y="${ y - 12 }" width="12" height="24" rx="6" fill="var(--${ BEAD_FILLS[ row ] })"/>` ).join( '' );
		} ).join( '' ) }` ),

	sled: svg( 'sled', '0 0 200 160', `
		<path class="hill" d="M0 122L200 139.5V160H0Z" fill="var(--white)"/>
		<g class="ride"><g transform="rotate(5 100 110)">
			<path d="M22 126H150C186 126 190 84 160 80C148 80 146 94 156 98" fill="none" stroke="var(--ink)" stroke-width="9" stroke-linecap="round"/>
			<path d="M52 126V92M122 126V92" stroke="var(--ink)" stroke-width="9"/>
			<rect x="18" y="76" width="130" height="18" rx="5" fill="var(--coral)"/>
			<path d="M156 82C130 44 96 52 70 72" fill="none" stroke="var(--ink)" stroke-width="4"/>
		</g></g>
		<g fill="var(--white)"><circle cx="30" cy="30" r="6"/><circle cx="88" cy="20" r="4"/><circle cx="168" cy="34" r="6"/><circle cx="130" cy="14" r="3"/></g>` ),

	snail: svg( 'snail', '0 0 200 160', `
		<path d="M8 142H118" stroke="var(--white)" stroke-width="7" stroke-linecap="round"/>
		<g class="snail-body">
		<path d="M40 138C70 130 108 130 132 118C142 110 138 84 152 76C170 66 188 82 182 100C176 128 158 144 130 144H46Z" fill="var(--coral)"/>
		<path d="M158 78L150 48M172 78L180 50" stroke="var(--coral)" stroke-width="7" stroke-linecap="round"/>
		<circle cx="150" cy="46" r="8" fill="var(--ink)"/><circle cx="181" cy="48" r="8" fill="var(--ink)"/>
		</g>
		<circle cx="92" cy="84" r="50" fill="var(--ink)"/>
		<path d="M92 84c0-8 12-8 12 2s-14 16-24 6-4-32 14-32 32 16 28 34-22 28-40 24" fill="none" stroke="var(--marigold)" stroke-width="8" stroke-linecap="round"/>` ),

	puzzle: svg( 'puzzle', '0 0 200 160', `
		<rect x="28" y="8" width="144" height="144" rx="12" fill="var(--ink)"/>
		${ [ 1, 2, 3, 4, 5, 6, 7, 0, 8 ].map( ( n, i ) => n
		? `<g class="tile" data-cell="${ i }" transform="translate(${ 38 + ( ( i % 3 ) * 42 ) } ${ 18 + ( Math.floor( i / 3 ) * 42 ) })"><rect width="40" height="40" rx="6" fill="var(--${ n % 2 ? 'white' : 'marigold' })"/><text x="20" y="29" text-anchor="middle" font-size="26" font-weight="900" fill="var(--ink)">${ n }</text></g>`
		: '' ).join( '' ) }` ),
};

/**
 * Swap each `[art:name]` paragraph the demos save for its drawing.
 *
 * @param {string} html Rendered slider markup.
 * @return {string} The markup with its illustrations.
 */
export const withArt = ( html ) =>
	html.replace( /<p[^>]*>\[art:(\w+)\]<\/p>/g, ( whole, name ) => {
		if ( ! ART[ name ] ) {
			throw new Error( `No illustration called "${ name }" in site/art.mjs` );
		}
		return ART[ name ];
	} );

export const art = ( name ) => withArt( `<p>[art:${ name }]</p>` );
