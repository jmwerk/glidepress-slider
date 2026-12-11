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

import { OFFSET, PER_PAGE, taxTerms } from './limits';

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
	const terms = taxTerms(
		attributes,
		taxonomies.map( ( taxonomy ) => taxonomy.slug ),
	);

	return {
		per_page: perPage,
		offset,
		orderby: orderBy,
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

/** Terms offered while typing, per request. */
const SUGGESTIONS = 20;

/**
 * Picks terms of one taxonomy by name, searching as the author types rather
 * than loading a taxonomy that may hold thousands of terms.
 *
 * @param {Object}   props
 * @param {Object}   props.taxonomy Taxonomy, from REST.
 * @param {number[]} props.value    Selected term IDs.
 * @param {Function} props.onChange Called with the new term IDs.
 * @return {Element} Token field.
 */
function TermPicker( { taxonomy, value, onChange } ) {
	const [ input, setInput ] = useState( '' );
	const [ search, setSearch ] = useState( '' );

	useEffect( () => {
		const timer = setTimeout( () => setSearch( input ), 250 );
		return () => clearTimeout( timer );
	}, [ input ] );

	const { suggestions, selected } = useSelect(
		( select ) => {
			const { getEntityRecords } = select( coreStore );
			const query = { context: 'view', _fields: 'id,name' };

			return {
				suggestions:
					getEntityRecords( 'taxonomy', taxonomy.slug, {
						...query,
						search,
						per_page: SUGGESTIONS,
					} ) ?? [],
				selected: value.length
					? getEntityRecords( 'taxonomy', taxonomy.slug, {
						...query,
						include: value,
						per_page: Math.min( value.length, 100 ),
					} ) ?? []
					: [],
			};
		},
		[ taxonomy.slug, search, value ],
	);

	const names = Object.fromEntries(
		[ ...selected, ...suggestions ].map( ( term ) => [
			term.id,
			decodeEntities( term.name ),
		] ),
	);
	const ids = Object.fromEntries(
		Object.entries( names ).map( ( [ id, name ] ) => [ name, Number( id ) ] ),
	);

	return (
		<FormTokenField
			__nextHasNoMarginBottom
			__next40pxDefaultSize
			label={ taxonomy.name }
			// A term still loading shows its ID until its name arrives.
			value={ value.map( ( id ) => ( {
				id,
				value: names[ id ] ?? String( id ),
			} ) ) }
			suggestions={ suggestions.map( ( term ) => names[ term.id ] ) }
			onInputChange={ setInput }
			onChange={ ( tokens ) =>
				onChange(
					tokens
						.map( ( token ) => token.id ?? ids[ token ] )
						.filter( Number.isInteger ),
				)
			}
		/>
	);
}

export default function Edit( { attributes, setAttributes } ) {
	const { postType, perPage, offset, orderBy, order } = attributes;

	const { postTypes, posts, taxonomies } = useSelect(
		( select ) => {
			const core = select( coreStore );
			const currentId =
				select( 'core/editor' )?.getCurrentPostId?.() ?? null;
			// Only taxonomies in the REST API are listed: QuerySlides.php drops the rest.
			const typeTaxonomies = core.getTaxonomies( {
				type: postType,
				per_page: -1,
				context: 'view',
			} );

			return {
				postTypes: ( core.getPostTypes( { per_page: -1 } ) ?? [] ).filter(
					( item ) => item.viewable && item.slug !== 'attachment',
				),
				// Held back until the taxonomies arrive, so no unfiltered list flashes up.
				posts: typeTaxonomies
					? core.getEntityRecords(
						'postType',
						postType,
						restQuery( attributes, currentId, typeTaxonomies ),
					)
					: null,
				taxonomies: typeTaxonomies ?? [],
			};
		},
		[ attributes, postType ],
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
	let label = __( 'Loading posts…', 'glidepress-slider' );
	if ( posts && ! count ) {
		label = __(
			'No posts match this query, so it adds no slides.',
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
							} )
						}
					/>
					<QueryControls
						numberOfItems={ perPage }
						minItems={ PER_PAGE.min }
						maxItems={ PER_PAGE.max }
						onNumberOfItemsChange={ ( value ) =>
							setAttributes( { perPage: value } )
						}
						orderBy={ orderBy }
						order={ order }
						onOrderByChange={ ( value ) =>
							setAttributes( { orderBy: value } )
						}
						onOrderChange={ ( value ) =>
							setAttributes( { order: value } )
						}
					/>
					{ taxonomies.map( ( taxonomy ) => (
						<TermPicker
							key={ taxonomy.slug }
							taxonomy={ taxonomy }
							value={ terms[ taxonomy.slug ] ?? [] }
							onChange={ ( ids ) => setTerms( taxonomy.slug, ids ) }
						/>
					) ) }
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
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Exclude the current post', 'glidepress-slider' ) }
						checked={ attributes.excludeCurrent }
						onChange={ ( value ) =>
							setAttributes( { excludeCurrent: value } )
						}
					/>
				</PanelBody>
			</InspectorControls>
			<div { ...blockProps }>
				<span className="glidepress-query-editor__label">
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
