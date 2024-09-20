const { InnerBlocks } = wp.blockEditor;

const SliderPreview = ({ attributes }) => (
    <div
        className={`jw-slider${attributes.hasOverflow && attributes.transitionEffect === 'slide' ? ' jw-slider--overflow' : ''}${attributes.hasEqualHeight ? ' jw-slider--equal-height' : ''} jw-slider--effect-${attributes.transitionEffect}`}
        style={{
            '--arrow-color': attributes.arrowColor,
            '--arrow-background': attributes.arrowBackground,
            '--arrow-background-radius': `${attributes.arrowBackgroundRadius}px`,
            '--arrow-size': `${attributes.arrowSize}px`,
            '--pagination-color': attributes.paginationColor,
            '--pagination-inactive-color': attributes.paginationColorInactive,
            '--pagination-size': `${attributes.paginationSize}px`,
            '--transition-duration': `${attributes.transitionDuration}ms`,
        }}
        role="region"
        aria-label={attributes.ariaLabel}
    >
        <InnerBlocks
            allowedBlocks={['jw/slide']}
            template={[
                ['jw/slide', {}],
                ['jw/slide', {}],
                ['jw/slide', {}],
                ['jw/slide', {}],
            ]}
        />
    </div>
);

export default SliderPreview;