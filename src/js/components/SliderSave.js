const {__} = wp.i18n;
const {InnerBlocks} = wp.blockEditor;

const SliderSave = ({attributes}) => (
    <div
        className={`jw-slider swiper-container${attributes.hasOverflow && attributes.transitionEffect === 'slide' ? ' jw-slider--overflow' : ''}${attributes.hasEqualHeight ? ' jw-slider--equal-height' : ''} jw-slider--effect-${attributes.transitionEffect}`}
        data-config={attributes.jsonConfigs}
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
        data-reduced-motion={attributes.reducedMotion}
    >
        <div className="swiper-wrapper">
            <InnerBlocks.Content/>
        </div>
        {attributes.hasArrows && (
            <>
                <button className="swiper-button-prev" aria-label={__('Previous slide', 'jw')} type="button"></button>
                <button className="swiper-button-next" aria-label={__('Next slide', 'jw')} type="button"></button>
            </>
        )}
        {attributes.hasPagination && (
            <div className="swiper-pagination" role="tablist"></div>
        )}
    </div>
);

export default SliderSave;