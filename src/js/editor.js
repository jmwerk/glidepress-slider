const {__} = wp.i18n;
const {registerBlockType} = wp.blocks;
const {InspectorControls, InnerBlocks, PanelColorSettings} = wp.blockEditor;
const {
    PanelBody,
    ToggleControl,
    __experimentalNumberControl,
    RangeControl,
    TextControl,
    SelectControl,
    Notice
} = wp.components;
const {useEffect, useState, useMemo} = wp.element;
import SlidesAndResponsive from './slider-responsive-ui.js';

// Slide block registration
registerBlockType('jw/slide', {
    title: __('Slide', 'jw'),
    icon: 'columns',
    category: 'jw-custom-blocks',
    attributes: {},
    edit: () => (
        <div className="jw-slide-editor">
            <p className="jw-slide-editor__title">{__('Slide', 'jw')}</p>
            <InnerBlocks
                template={[
                    ['core/group', {}, [
                        ['core/paragraph', {placeholder: __('Add content here...', 'jw')}]
                    ]]
                ]}
            />
        </div>
    ),
    save: () => (
        <div className="jw-slide swiper-slide">
            <InnerBlocks.Content/>
        </div>
    ),
});

// Slider block registration
registerBlockType('jw/slider', {
    title: __('Slider', 'jw'),
    icon: 'images-alt',
    category: 'jw-custom-blocks',
    attributes: {
        hasAutoscroll: {
            type: 'boolean',
            default: false,
        },
        hasLoop: {
            type: 'boolean',
            default: false,
        },
        hasOverflow: {
            type: 'boolean',
            default: false,
        },
        hasEqualHeight: {
            type: 'boolean',
            default: false,
        },
        autoscrollDuration: {
            type: 'number',
            default: 5000,
        },
        breakpointMobile: {
            type: 'number',
            default: 576,
        },
        breakpointDesktop: {
            type: 'number',
            default: 1400,
        },
        slidesOnMobile: {
            type: 'number',
            default: 1,
        },
        slidesOnDesktop: {
            type: 'number',
            default: 1,
        },
        spaceBetweenMobile: {
            type: 'number',
            default: 40,
        },
        spaceBetweenDesktop: {
            type: 'number',
            default: 40,
        },
        jsonConfigs: {
            type: 'string',
        },
        hasArrows: {
            type: 'boolean',
            default: true,
        },
        hasPagination: {
            type: 'boolean',
            default: true,
        },
        arrowColor: {
            type: 'string',
            default: '#ffffff',
        },
        arrowBackground: {
            type: 'string',
            default: 'rgba(0,0,0,0.5)',
        },
        arrowBackgroundRadius: {
            type: 'number',
            default: 50,
        },
        arrowSize: {
            type: 'number',
            default: 44,
        },
        paginationColor: {
            type: 'string',
            default: '#007aff',
        },
        paginationColorInactive: {
            type: 'string',
            default: 'rgba(0,0,0,0.5)',
        },
        paginationSize: {
            type: 'number',
            default: 8,
        },
        enableKeyboardNavigation: {
            type: 'boolean',
            default: true,
        },
        reducedMotion: {
            type: 'string',
            default: 'no-preference',
        },
        ariaLabel: {
            type: 'string',
            default: 'Image Slider',
        },
        transitionEffect: {
            type: 'string',
            default: 'slide',
        },
        transitionDuration: {
            type: 'number',
            default: 300,
        },
        fadeEffect: {
            type: 'object',
            default: {
                crossFade: true,
            },
        },
        flipEffect: {
            type: 'object',
            default: {
                slideShadows: true,
                limitRotation: true,
            },
        },
        creativeEffect: {
            type: 'object',
            default: {
                prev: {
                    shadow: true,
                    translate: [0, 0, -400],
                },
                next: {
                    translate: ['100%', 0, 0],
                },
            },
        },
    },

    edit: ({attributes, setAttributes}) => {
        const [showNotice, setShowNotice] = useState(false);

        // Use useMemo to optimize JSON generation
        const jsonConfigs = useMemo(() => generateJson(attributes), [attributes]);

        useEffect(() => {
            setAttributes({jsonConfigs});
        }, [jsonConfigs, setAttributes]);

        useEffect(() => {
            const isNonSlideEffect = attributes.transitionEffect !== 'slide';
            if (isNonSlideEffect) {
                setAttributes({
                    hasOverflow: false,
                    slidesOnMobile: 1,
                    slidesOnDesktop: 1
                });
                setShowNotice(true);
            } else {
                setShowNotice(false);
            }
        }, [attributes.transitionEffect, setAttributes]);

        // Moved generateJson outside of the component to improve performance
        return (
            <>
                <InspectorControls>
                    <PanelBody title={__('General Settings', 'jw')} initialOpen={true}>
                        <ToggleControl
                            label={__('Loop', 'jw')}
                            checked={attributes.hasLoop}
                            onChange={(value) => setAttributes({hasLoop: value})}
                        />
                        <ToggleControl
                            label={__('Show overflow slides', 'jw')}
                            checked={attributes.hasOverflow}
                            onChange={(value) => setAttributes({hasOverflow: value})}
                            disabled={attributes.transitionEffect !== 'slide'}
                        />
                        <ToggleControl
                            label={__('Equal height slides', 'jw')}
                            checked={attributes.hasEqualHeight}
                            onChange={(value) => setAttributes({hasEqualHeight: value})}
                        />
                    </PanelBody>

                    <PanelBody title={__('Transition Effects', 'jw')} initialOpen={false}>
                        <SelectControl
                            label={__('Transition Effect', 'jw')}
                            value={attributes.transitionEffect}
                            options={[
                                {label: 'Slide', value: 'slide'},
                                {label: 'Fade', value: 'fade'},
                                {label: 'Flip', value: 'flip'},
                                {label: 'Creative', value: 'creative'},
                            ]}
                            onChange={(value) => setAttributes({transitionEffect: value})}
                        />
                        <RangeControl
                            label={__('Transition Duration (ms)', 'jw')}
                            value={attributes.transitionDuration}
                            onChange={(value) => setAttributes({transitionDuration: value})}
                            min={100}
                            max={2000}
                            step={50}
                        />
                        {showNotice && (
                            <Notice status="info" isDismissible={false}>
                                {__('Overflow has been disabled and slides per view set to 1 for all screen sizes due to the selected transition effect.', 'jw')}
                            </Notice>
                        )}
                        {/* Add effect-specific controls as needed */}
                    </PanelBody>

                    <PanelBody title={__('Autoplay Settings', 'jw')} initialOpen={false}>
                        <ToggleControl
                            label={__('Enable Autoscroll', 'jw')}
                            checked={attributes.hasAutoscroll}
                            onChange={(value) => setAttributes({hasAutoscroll: value})}
                        />
                        {attributes.hasAutoscroll && (
                            <__experimentalNumberControl
                                label={__('Duration of autoscroll in milliseconds', 'jw')}
                                isShiftStepEnabled={true}
                                onChange={(value) => setAttributes({autoscrollDuration: value})}
                                shiftStep={100}
                                step={100}
                                min={100}
                                value={attributes.autoscrollDuration}
                            />
                        )}
                    </PanelBody>

                    <PanelBody title={__('Navigation Settings', 'jw')} initialOpen={false}>
                        <ToggleControl
                            label={__('Show Arrows', 'jw')}
                            checked={attributes.hasArrows}
                            onChange={(value) => setAttributes({hasArrows: value})}
                        />
                        {attributes.hasArrows && (
                            <>
                                <PanelColorSettings
                                    title={__('Arrow Colors', 'jw')}
                                    colorSettings={[
                                        {
                                            value: attributes.arrowColor,
                                            onChange: (color) => setAttributes({arrowColor: color}),
                                            label: __('Arrow Color', 'jw'),
                                        },
                                        {
                                            value: attributes.arrowBackground,
                                            onChange: (color) => setAttributes({arrowBackground: color}),
                                            label: __('Arrow Background', 'jw'),
                                        },
                                    ]}
                                />
                                <RangeControl
                                    label={__('Arrow Background Radius', 'jw')}
                                    value={attributes.arrowBackgroundRadius}
                                    onChange={(value) => setAttributes({arrowBackgroundRadius: value})}
                                    min={0}
                                    max={50}
                                />
                                <RangeControl
                                    label={__('Arrow Size', 'jw')}
                                    value={attributes.arrowSize}
                                    onChange={(value) => setAttributes({arrowSize: value})}
                                    min={20}
                                    max={60}
                                />
                            </>
                        )}
                        <ToggleControl
                            label={__('Show Pagination', 'jw')}
                            checked={attributes.hasPagination}
                            onChange={(value) => setAttributes({hasPagination: value})}
                        />
                        {attributes.hasPagination && (
                            <>
                                <PanelColorSettings
                                    title={__('Pagination Color', 'jw')}
                                    colorSettings={[
                                        {
                                            value: attributes.paginationColor,
                                            onChange: (color) => setAttributes({paginationColor: color}),
                                            label: __('Pagination Color', 'jw'),
                                        },
                                        {
                                            value: attributes.paginationColorInactive,
                                            onChange: (color) => setAttributes({paginationColorInactive: color}),
                                            label: __('Pagination Inactive Color', 'jw'),
                                        },
                                    ]}
                                />
                                <RangeControl
                                    label={__('Pagination Size', 'jw')}
                                    value={attributes.paginationSize}
                                    onChange={(value) => setAttributes({paginationSize: value})}
                                    min={4}
                                    max={20}
                                />
                            </>
                        )}
                    </PanelBody>

                    <PanelBody title={__('Responsive Settings', 'jw')} initialOpen={false}>
                        {attributes.transitionEffect === 'slide' ? (
                            <>
                                <SlidesAndResponsive attributes={attributes} setAttributes={setAttributes} sizename={'Mobile'}/>
                                <SlidesAndResponsive attributes={attributes} setAttributes={setAttributes} sizename={'Desktop'}/>
                            </>
                        ) : (
                            <Notice status="info" isDismissible={false}>
                                {__('Responsive settings are disabled for the selected transition effect.', 'jw')}
                            </Notice>
                        )}
                    </PanelBody>

                    <PanelBody title={__('Accessibility Settings', 'jw')} initialOpen={false}>
                        <TextControl
                            label={__('ARIA Label', 'jw')}
                            value={attributes.ariaLabel}
                            onChange={(value) => setAttributes({ariaLabel: value})}
                        />
                        <ToggleControl
                            label={__('Enable Keyboard Navigation', 'jw')}
                            checked={attributes.enableKeyboardNavigation}
                            onChange={(value) => setAttributes({enableKeyboardNavigation: value})}
                        />
                        <SelectControl
                            label={__('Reduced Motion', 'jw')}
                            value={attributes.reducedMotion}
                            options={[
                                {label: 'No Preference', value: 'no-preference'},
                                {label: 'Reduce', value: 'reduce'},
                            ]}
                            onChange={(value) => setAttributes({reducedMotion: value})}
                        />
                    </PanelBody>
                </InspectorControls>
                <SliderPreview attributes={attributes}/>
            </>
        );
    },

    save: ({attributes}) => (
        <SliderSave attributes={attributes}/>
    ),
});

// Helper functions and components
const generateJson = (attributes) => {
    const baseConfig = {
        slidesPerView: attributes.transitionEffect === 'slide' ? attributes.slidesOnMobile : 1,
        spaceBetween: `${attributes.spaceBetweenMobile}px`,
        breakpoints: attributes.transitionEffect === 'slide' ? {
            [attributes.breakpointMobile]: {
                slidesPerView: attributes.slidesOnDesktop,
                spaceBetween: `${attributes.spaceBetweenDesktop}px`
            }
        } : {},
        speed: attributes.transitionDuration,
    };

    // Add effect-specific configurations
    switch (attributes.transitionEffect) {
        case 'fade':
            baseConfig.effect = 'fade';
            baseConfig.fadeEffect = attributes.fadeEffect;
            break;
        case 'flip':
            baseConfig.effect = 'flip';
            baseConfig.flipEffect = attributes.flipEffect;
            break;
        case 'creative':
            baseConfig.effect = 'creative';
            baseConfig.creativeEffect = attributes.creativeEffect;
            break;
        default:
            baseConfig.effect = 'slide';
    }

    // Add other configurations
    if (attributes.hasAutoscroll) {
        baseConfig.autoplay = {delay: attributes.autoscrollDuration};
    }
    if (attributes.hasLoop) {
        baseConfig.loop = true;
    }
    if (attributes.hasOverflow && attributes.transitionEffect === 'slide') {
        baseConfig.watchOverflow = true;
        baseConfig.watchSlidesProgress = true;
    }
    baseConfig.autoHeight = !attributes.hasEqualHeight;

    return JSON.stringify(baseConfig);
};

const SliderPreview = ({attributes}) => (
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
                <div className="swiper-button-prev" aria-label={__('Previous slide', 'jw')}></div>
                <div className="swiper-button-next" aria-label={__('Next slide', 'jw')}></div>
            </>
        )}
        {attributes.hasPagination && (
            <div className="swiper-pagination" role="tablist"></div>
        )}
    </div>
);