const {__} = wp.i18n;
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
import SlidesAndResponsive from '../../components/SlidesAndResponsive';
import SliderPreview from '../../components/SliderPreview';
import generateJson from '../../utils/generateJson';

const Edit = ({attributes, setAttributes}) => {
    const [showNotice, setShowNotice] = useState(false);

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
                            <SlidesAndResponsive attributes={attributes} setAttributes={setAttributes}
                                                 sizename={'Mobile'}/>
                            <SlidesAndResponsive attributes={attributes} setAttributes={setAttributes}
                                                 sizename={'Desktop'}/>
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
};

export default Edit;