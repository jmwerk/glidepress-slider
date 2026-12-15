import { __, _n, sprintf } from '@wordpress/i18n';
import {
	BlockContextProvider,
	InspectorControls,
	useBlockProps,
	useInnerBlocksProps,
} from '@wordpress/block-editor';
import {
	FormTokenField,
	PanelBody,
	QueryControls,
	RangeControl,
	SelectControl,
	ToggleControl,
} from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { useEffect, useState } from '@wordpress/element';
import { decodeEntities } from '@wordpress/html-entities';

import { OFFSET, PER_PAGE, includeIds, maxPosts, taxTerms } from './limits';

const ALLOWED_BLOCKS = [ 'glidepress/slide' ];

const TEMPLATE = [
	[
		'glidepress/slide',
		{},
		[
			[ 'core/post-featured-image' ],
			[ 'core/post-title', { isLink: true } ],
			[ 'core/post-excerpt' ],
		],
	],
];

/**
 * REST query args matching what `QuerySlides::query_args()` asks WP_Query for,
 * so the posts previewed here are the ones the page will show.
 *
 * Several taxonomies narrow together, as the REST API combines them by default.
 *
 * @param {Object}      attributes Block attributes.
 * @param {number|null} currentId  Post being edited, if any.
 * @param {Object[]}    taxonomies The post type's taxonomies, from REST.
 * @return {Object} Query for getEntityRecords().
 */
export function restQuery( attributes, currentId, taxonomies = [] ) {
	const { perPage, offset, orderBy, order, excludeCurrent } = attributes;
	const picked = includeIds( attributes );

	// Hand-picked posts are the whole query, in the order they were picked.
	if ( picked.length ) {
		const kept = picked.filter( ( id ) => ! excludeCurrent || id !== currentId );
		// WP_Query ignores `exclude` beside `include`; 0 matches nothing, where [] would match all.
		const include = kept.length ? kept : [ 0 ];

		return {
			include,
			orderby: 'include',
			per_page: include.length,
			status: 'publish',
		};
	}

	const terms = taxTerms(
		attributes,
		taxonomies.map( ( taxonomy ) => taxonomy.slug ),
	);

	return {
		per_page: perPage,
		offset,
		// The REST API has no random order; the preview shows the newest instead.
		orderby: orderBy === 'rand' ? 'date' : orderBy,
		order,
		status: 'publish',
		...Object.fromEntries(
			taxonomies
				.filter( ( taxonomy ) => terms[ taxonomy.slug ] )
				.map( ( taxonomy ) => [
					taxonomy.rest_base || taxonomy.slug,
					terms[ taxonomy.slug ],
				] ),
		),
		...( excludeCurrent && currentId && { exclude: [ currentId ] } ),
	};
}

/** The REST API's ceiling on `per_page`. */
const REST_MAX = 100;

/**
 * The REST queries the preview needs. Sticky posts first takes two, stickies
 * and the rest, since REST cannot order by stickiness; `previewPosts()` joins
 * them and applies the offset as `QuerySlides::sticky_first()` does.
 *
 * @param {Object}      attributes Block attributes.
 * @param {number|null} currentId  Post being edited, if any.
 * @param {Object[]}    taxonomies The post type's taxonomies, from REST.
 * @return {Object[]} Queries for getEntityRecords().
 */
export function previewQueries( attributes, currentId, taxonomies = [] ) {
	const query = restQuery( attributes, currentId, taxonomies );

	if (
		! attributes.stickyFirst ||
		attributes.postType !== 'post' ||
		query.include
	) {
		return [ query ];
	}

	const head = {
		...query,
		offset: 0,
		per_page: Math.min( REST_MAX, attributes.offset + attributes.perPage ),
	};

	return [
		{ ...head, sticky: true },
		{ ...head, sticky: false },
	];
}

/**
 * Posts the preview shows, from the results of `previewQueries()`.
 *
 * @param {Array<Object[]|null>} results    Each query's posts, null while loading.
 * @param {Object}               attributes Block attributes.
 * @return {Object[]|null} Posts, or null while any query is loading.
 */
export function previewPosts( results, attributes ) {
	if ( results.some( ( posts ) => ! posts ) ) {
		return null;
	}

	if ( results.length === 1 ) {
		return results[ 0 ];
	}

	return results
		.flat()
		.slice( attributes.offset, attributes.offset + attributes.perPage );
}

/**
 * The Order by choices, each an `orderBy/order` pair as QueryControls takes them.
 *
 * @param {string}  order         Current order, kept by Random, which has none.
 * @param {boolean} withMenuOrder Whether the post type has a menu order.
 * @return {Object[]} Options.
 */
function orderOptions( order, withMenuOrder ) {
	return [
		{ label: __( 'Newest to oldest', 'glidepress-slider' ), value: 'date/desc' },
		{ label: __( 'Oldest to newest', 'glidepress-slider' ), value: 'date/asc' },
		{
			label: __( 'Recently updated first', 'glidepress-slider' ),
			value: 'modified/desc',
		},
		{
			label: __( 'Least recently updated first', 'glidepress-slider' ),
			value: 'modified/asc',
		},
		/* translators: Order posts by title, ascending. */
		{ label: __( 'A → Z', 'glidepress-slider' ), value: 'title/asc' },
		/* translators: Order posts by title, descending. */
		{ label: __( 'Z → A', 'glidepress-slider' ), value: 'title/desc' },
		...( withMenuOrder
			? [
				{
					label: __( 'Menu order', 'glidepress-slider' ),
					value: 'menu_order/asc',
				},
				{
					label: __( 'Menu order, reversed', 'glidepress-slider' ),
					value: 'menu_order/desc',
				},
			]
			: [] ),
		{ label: __( 'Random', 'glidepress-slider' ), value: `rand/${ order }` },
	];
}

/** Records offered while typing, per request. */
const SUGGESTIONS = 20;

/**
 * Picks records of one entity by name, searching as the author types rather
 * than loading a list that may hold thousands of terms or posts.
 *
 * @param {Object}                  props
 * @param {string}                  props.kind        Entity kind: `taxonomy` or `postType`.
 * @param {string}                  props.name        Taxonomy or post type slug.
 * @param {string}                  props.label       Field label.
 * @param {string}                  [props.help]      Help text.
 * @param {number}                  [props.maxLength] Most records that can be picked.
 * @param {number[]}                props.value       Picked record IDs, in order.
 * @param {(ids: number[]) => void} props.onChange    Called with the new record IDs.
 * @return {Element} Token field.
 */
function RecordPicker( {
	kind,
	name,
	label,
	help,
	maxLength,
	value,
	onChange,
} ) {
	const [ input, setInput ] = useState( '' );
	const [ search, setSearch ] = useState( '' );

	useEffect( () => {
		const timer = setTimeout( () => setSearch( input ), 250 );
		return () => clearTimeout( timer );
	}, [ input ] );

	const isPost = kind === 'postType';

	const { suggestions, selected } = useSelect(
		( select ) => {
			const { getEntityRecords } = select( coreStore );
			const query = {
				context: 'view',
				_fields: isPost ? 'id,title' : 'id,name',
				...( isPost && { status: 'publish' } ),
			};

			return {
				suggestions:
					getEntityRecords( kind, name, {
						...query,
						search,
						per_page: SUGGESTIONS,
					} ) ?? [],
				selected: value.length
					? getEntityRecords( kind, name, {
						...query,
						include: value,
						per_page: Math.min( value.length, REST_MAX ),
					} ) ?? []
					: [],
			};
		},
		[ kind, name, isPost, search, value ],
	);

	const labels = recordLabels( [ ...selected, ...suggestions ], isPost );
	const ids = Object.fromEntries(
		Object.entries( labels ).map( ( [ id, text ] ) => [ text, Number( id ) ] ),
	);

	return (
		<FormTokenField
			__nextHasNoMarginBottom
			__next40pxDefaultSize
			label={ label }
			maxLength={ maxLength }
			// A record still loading shows its ID until its name arrives.
			value={ value.map( ( id ) => ( {
				id,
				value: labels[ id ] ?? `#${ id }`,
			} ) ) }
			suggestions={ suggestions.map( ( record ) => labels[ record.id ] ) }
			onInputChange={ setInput }
			onChange={ ( tokens ) =>
				onChange(
					tokens
						.map( ( token ) => token.id ?? ids[ token ] )
						.filter( Number.isInteger ),
				)
			}
			{ ...( help && { help } ) }
		/>
	);
}

/**
 * A label per record, telling apart records that share a name by their ID.
 *
 * @param {Object[]} records Terms or posts, from REST.
 * @param {boolean}  isPost  Whether they are posts, named by title.
 * @return {Object<number, string>} Labels by record ID.
 */
export function recordLabels( records, isPost ) {
	const names = Object.fromEntries(
		records.map( ( record ) => [
			record.id,
			decodeEntities(
				( isPost ? record.title?.rendered : record.name ) ||
					__( '(no title)', 'glidepress-slider' ),
			),
		] ),
	);
	const counts = {};
	Object.values( names ).forEach( ( text ) => {
		counts[ text ] = ( counts[ text ] ?? 0 ) + 1;
	} );

	return Object.fromEntries(
		Object.entries( names ).map( ( [ id, text ] ) => [
			id,
			counts[ text ] > 1 ? `${ text } (#${ id })` : text,
		] ),
	);
}

/** Editor post types in which a block can stand in for a page that lists posts. */
const TEMPLATE_TYPES = [ 'wp_template', 'wp_template_part' ];

/**
 * The attributes the preview queries with. A block inheriting the page's query
 * cannot know which archive it will sit on, so it previews the latest posts, as
 * many as the blog lists per page.
 *
 * @param {Object}           attributes  Block attributes.
 * @param {number|undefined} sitePerPage The Reading setting, when readable.
 * @return {Object} Attributes to preview.
 */
export function previewAttributes( attributes, sitePerPage ) {
	if ( ! attributes.inherit ) {
		return attributes;
	}

	return {
		...attributes,
		postType: 'post',
		perPage: Math.min( REST_MAX, Math.max( 1, sitePerPage || 10 ) ),
		offset: 0,
		orderBy: 'date',
		order: 'desc',
		categories: [],
		taxQuery: {},
		include: [],
		stickyFirst: false,
		excludeCurrent: false,
	};
}

export default function Edit( { attributes, setAttributes } ) {
	const { postType, perPage, offset, orderBy, order, stickyFirst, inherit } =
		attributes;
	const include = includeIds( attributes );
	const filtered = ! include.length;

	const { postTypes, posts, taxonomies, withMenuOrder, inTemplate } = useSelect(
		( select ) => {
			const core = select( coreStore );
			const editor = select( 'core/editor' );
			const currentId = editor?.getCurrentPostId?.() ?? null;
			const shown = previewAttributes(
				attributes,
				inherit
					? core.getEntityRecord( 'root', 'site' )?.posts_per_page
					: undefined,
			);
			// Only taxonomies in the REST API are listed: QuerySlides.php drops the rest.
			const typeTaxonomies = core.getTaxonomies( {
				type: shown.postType,
				per_page: -1,
				context: 'view',
			} );

			return {
				postTypes: ( core.getPostTypes( { per_page: -1 } ) ?? [] ).filter(
					( item ) => item.viewable && item.slug !== 'attachment',
				),
				// Held back until the taxonomies arrive, so no unfiltered list flashes up.
				posts: typeTaxonomies
					? previewPosts(
						previewQueries( shown, currentId, typeTaxonomies ).map(
							( query ) =>
								core.getEntityRecords(
									'postType',
									shown.postType,
									query,
								),
						),
						shown,
					)
					: null,
				taxonomies: typeTaxonomies ?? [],
				// The REST API only orders by menu order where WordPress keeps one.
				withMenuOrder: Boolean(
					core.getPostType( postType )?.supports?.[
						'page-attributes'
					],
				),
				inTemplate: TEMPLATE_TYPES.includes(
					editor?.getCurrentPostType?.(),
				),
			};
		},
		[ attributes, postType, inherit ],
	);

	const terms = taxTerms(
		attributes,
		taxonomies.map( ( taxonomy ) => taxonomy.slug ),
	);

	/**
	 * Store one taxonomy's terms. The 2.x `categories` moves into `taxQuery`
	 * here, the first time the author changes the filter, never on load.
	 *
	 * @param {string}   slug Taxonomy.
	 * @param {number[]} ids  Term IDs.
	 */
	const setTerms = ( slug, ids ) =>
		setAttributes( {
			taxQuery: Object.fromEntries(
				Object.entries( { ...terms, [ slug ]: ids } ).filter(
					( [ , list ] ) => list.length,
				),
			),
			categories: [],
		} );

	const count = posts?.length ?? 0;
	const isEmpty = Boolean( posts ) && ! count;
	let label = __( 'Loading posts…', 'glidepress-slider' );
	if ( isEmpty && include.length && ! inherit ) {
		label = __(
			'None of the chosen posts is published, so this adds no slides.',
			'glidepress-slider',
		);
	} else if ( isEmpty ) {
		label = __(
			'No posts match these settings, so this adds no slides. With no other slides, the slider is left off the page.',
			'glidepress-slider',
		);
	} else if ( posts && inherit ) {
		label = __(
			'Repeats this slide for each post the page lists. Previewing the latest posts.',
			'glidepress-slider',
		);
	} else if ( posts ) {
		label = sprintf(
			/* translators: %d: number of posts. */
			_n(
				'Repeats this slide for %d post',
				'Repeats this slide for %d posts',
				count,
				'glidepress-slider',
			),
			count,
		);
	}

	const blockProps = useBlockProps( { className: 'glidepress-query-editor' } );
	const innerBlocksProps = useInnerBlocksProps(
		{},
		{
			allowedBlocks: ALLOWED_BLOCKS,
			template: TEMPLATE,
			// One template slide; another would repeat per post as well.
			renderAppender: false,
		},
	);

	return (
		<>
			<InspectorControls>
				<PanelBody title={ __( 'Query', 'glidepress-slider' ) }>
					{ ( inTemplate || inherit ) && (
						<ToggleControl
							__nextHasNoMarginBottom
							label={ __( 'Use the page’s posts', 'glidepress-slider' ) }
							help={ __(
								'On archive, search and blog pages, show the posts the page lists, as many as it lists.',
								'glidepress-slider',
							) }
							checked={ inherit }
							onChange={ ( value ) =>
								setAttributes( { inherit: value } )
							}
						/>
					) }
					{ ! inherit && (
						<>
							<SelectControl
								__nextHasNoMarginBottom
								__next40pxDefaultSize
								label={ __( 'Post type', 'glidepress-slider' ) }
								value={ postType }
								options={ postTypes.map( ( item ) => ( {
									label: item.name,
									value: item.slug,
								} ) ) }
								onChange={ ( value ) =>
									setAttributes( {
										postType: value,
										categories: [],
										taxQuery: {},
										include: [],
										// The REST preview would reject a menu order the new type lacks.
										...( orderBy === 'menu_order' &&
											! postTypes.find( ( item ) => item.slug === value )
												?.supports?.[ 'page-attributes' ] && {
											orderBy: 'date',
										} ),
									} )
								}
							/>
							<RecordPicker
								kind="postType"
								name={ postType }
								label={ __( 'Choose posts', 'glidepress-slider' ) }
								help={ __(
									'Shows exactly these, in this order. Leave empty to choose by the settings below.',
									'glidepress-slider',
								) }
								maxLength={ maxPosts() }
								value={ include }
								onChange={ ( ids ) => setAttributes( { include: ids } ) }
							/>
							{ filtered && (
								<>
									<QueryControls
										numberOfItems={ perPage }
										minItems={ PER_PAGE.min }
										maxItems={ maxPosts() }
										onNumberOfItemsChange={ ( value ) =>
											setAttributes( { perPage: value } )
										}
										orderBy={ orderBy }
										order={ order }
										orderByOptions={ orderOptions( order, withMenuOrder ) }
										onOrderByChange={ ( value ) =>
											setAttributes( { orderBy: value } )
										}
										onOrderChange={ ( value ) =>
											setAttributes( { order: value } )
										}
									/>
									{ taxonomies.map( ( taxonomy ) => (
										<RecordPicker
											key={ taxonomy.slug }
											kind="taxonomy"
											name={ taxonomy.slug }
											label={ taxonomy.name }
											value={ terms[ taxonomy.slug ] ?? [] }
											onChange={ ( ids ) =>
												setTerms( taxonomy.slug, ids )
											}
										/>
									) ) }
									{ orderBy === 'rand' && (
										<p className="components-base-control__help">
											{ __(
												'A page cache keeps showing the order it saved. For a fresh order on every visit, turn on Random order in the slider’s More settings instead.',
												'glidepress-slider',
											) }
										</p>
									) }
									{ postType === 'post' && (
										<ToggleControl
											__nextHasNoMarginBottom
											label={ __( 'Sticky posts first', 'glidepress-slider' ) }
											help={ __(
												'Matching sticky posts lead, in the order above.',
												'glidepress-slider',
											) }
											checked={ stickyFirst }
											onChange={ ( value ) =>
												setAttributes( { stickyFirst: value } )
											}
										/>
									) }
									<RangeControl
										__nextHasNoMarginBottom
										__next40pxDefaultSize
										label={ __( 'Offset', 'glidepress-slider' ) }
										help={ __(
											'Skip this many posts from the start.',
											'glidepress-slider',
										) }
										value={ offset }
										min={ OFFSET.min }
										max={ OFFSET.max }
										onChange={ ( value ) =>
											setAttributes( { offset: value ?? 0 } )
										}
									/>
								</>
							) }
							<ToggleControl
								__nextHasNoMarginBottom
								label={ __( 'Exclude the current post', 'glidepress-slider' ) }
								checked={ attributes.excludeCurrent }
								onChange={ ( value ) =>
									setAttributes( { excludeCurrent: value } )
								}
							/>
						</>
					) }
				</PanelBody>
			</InspectorControls>
			<div { ...blockProps }>
				<span
					className={ `glidepress-query-editor__label${
						isEmpty ? ' is-empty' : ''
					}` }
				>
					{ label }
				</span>
				{ /* The template previews the first post; the rest repeat it. */ }
				<BlockContextProvider
					value={ { postId: posts?.[ 0 ]?.id, postType } }
				>
					<div { ...innerBlocksProps } />
				</BlockContextProvider>
			</div>
		</>
	);
}
