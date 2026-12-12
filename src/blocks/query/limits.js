/**
 * Bounds for the query options, mirrored by `QuerySlides::query_args()` in
 * PHP, which enforces them — these only shape the editor controls.
 * src/blocks/test/php-mirrors.test.js keeps the two equal.
 */
export const PER_PAGE = { min: 1, max: 50 };
export const OFFSET = { min: 0, max: 100 };

/**
 * Most posts one block may show: `PER_PAGE.max` as `glidepress_slider_query_max`
 * left it, which `QuerySlides::editor_settings()` prints for the editor.
 *
 * @return {number} Post count ceiling.
 */
export function maxPosts() {
	const max = Number( globalThis.glidepressSliderQuery?.max );

	return Number.isInteger( max ) && max >= PER_PAGE.min
		? Math.min( max, 100 )
		: PER_PAGE.max;
}

/**
 * Terms to filter by, per taxonomy, as `QuerySlides::tax_terms()` reads them:
 * `taxQuery`, plus the 2.x `categories` as `category` when `taxQuery` names no
 * category, kept to the post type's taxonomies and to positive term IDs.
 *
 * @param {Object}   attributes            Block attributes.
 * @param {Object}   attributes.taxQuery   Term IDs by taxonomy.
 * @param {number[]} attributes.categories The 2.x category filter.
 * @param {string[]} taxonomies            Slugs of the post type's REST taxonomies.
 * @return {Object<string, number[]>} Term IDs by taxonomy; none left empty.
 */
export function taxTerms( { taxQuery = {}, categories = [] }, taxonomies ) {
	const requested = {
		...( categories.length && { category: categories } ),
		...taxQuery,
	};

	return Object.fromEntries(
		Object.entries( requested )
			.filter( ( [ taxonomy ] ) => taxonomies.includes( taxonomy ) )
			.map( ( [ taxonomy, ids ] ) => [
				taxonomy,
				[
					...new Set(
						( Array.isArray( ids ) ? ids : [] ).filter(
							( id ) => Number.isInteger( id ) && id > 0,
						),
					),
				],
			] )
			.filter( ( [ , ids ] ) => ids.length ),
	);
}

/**
 * Hand-picked post IDs as `QuerySlides::include_ids()` reads them: positive,
 * distinct, in the order picked, at most `maxPosts()`.
 *
 * @param {Object}   attributes         Block attributes.
 * @param {number[]} attributes.include Picked post IDs.
 * @return {number[]} Post IDs.
 */
export function includeIds( { include = [] } ) {
	return [
		...new Set(
			( Array.isArray( include ) ? include : [] ).filter(
				( id ) => Number.isInteger( id ) && id > 0,
			),
		),
	].slice( 0, maxPosts() );
}
