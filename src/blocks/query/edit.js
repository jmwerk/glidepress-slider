import { __, _n, sprintf } from '@wordpress/i18n';
import {
	BlockContextProvider,
	InspectorControls,
	useBlockProps,
	useInnerBlocksProps,
} from '@wordpress/block-editor';
import {
	PanelBody,
	QueryControls,
	RangeControl,
	SelectControl,
	ToggleControl,
} from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';

import { OFFSET, PER_PAGE } from './limits';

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
 * @param {Object}      attributes Block attributes.
 * @param {number|null} currentId  Post being edited, if any.
 * @return {Object} Query for getEntityRecords().
 */
export function restQuery( attributes, currentId ) {
	const { perPage, offset, orderBy, order, categories, excludeCurrent } =
		attributes;

	return {
		per_page: perPage,
		offset,
		orderby: orderBy,
		order,
		status: 'publish',
		...( categories.length && { categories } ),
		...( excludeCurrent && currentId && { exclude: [ currentId ] } ),
	};
}

export default function Edit( { attributes, setAttributes } ) {
	const { postType, perPage, offset, orderBy, order, categories } =
		attributes;

	const { postTypes, posts, categoryList, supportsCategories } = useSelect(
		( select ) => {
			const core = select( coreStore );
			const currentId =
				select( 'core/editor' )?.getCurrentPostId?.() ?? null;
			const type = core.getPostType( postType );
			const withCategories = Boolean(
				type?.taxonomies?.includes( 'category' ),
			);

			return {
				postTypes: ( core.getPostTypes( { per_page: -1 } ) ?? [] ).filter(
					( item ) => item.viewable && item.slug !== 'attachment',
				),
				posts: core.getEntityRecords(
					'postType',
					postType,
					restQuery(
						withCategories
							? attributes
							: { ...attributes, categories: [] },
						currentId,
					),
				),
				categoryList: withCategories
					? core.getEntityRecords( 'taxonomy', 'category', {
						per_page: -1,
						context: 'view',
					} ) ?? []
					: [],
				supportsCategories: withCategories,
			};
		},
		[ attributes, postType ],
	);

	const categoriesById = Object.fromEntries(
		categoryList.map( ( term ) => [ term.id, term ] ),
	);
	const categoriesByName = Object.fromEntries(
		categoryList.map( ( term ) => [ term.name, term ] ),
	);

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
							setAttributes( { postType: value, categories: [] } )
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
						{ ...( supportsCategories && {
							categorySuggestions: categoriesByName,
							selectedCategories: categories
								.map( ( id ) => categoriesById[ id ] )
								.filter( Boolean ),
							onCategoryChange: ( tokens ) =>
								setAttributes( {
									categories: tokens
										.map(
											( token ) =>
												token.id ??
												categoriesByName[ token ]?.id,
										)
										.filter( Number.isInteger ),
								} ),
						} ) }
					/>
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
