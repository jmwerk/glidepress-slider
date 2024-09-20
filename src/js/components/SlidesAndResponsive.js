const { __ } = wp.i18n;
const { PanelBody, __experimentalNumberControl, RangeControl, TextControl } = wp.components;

const SlidesAndResponsive = ({ attributes, setAttributes, sizename }) => {
    return (
        <PanelBody
            title={`${sizename} settings`}
            initialOpen={false}
        >
            {!(sizename === 'Desktop') && (
                <__experimentalNumberControl
                    label={__('Breakpoint', 'jw')}
                    isShiftStepEnabled={true}
                    onChange={(value) => setAttributes({[`breakpoint${sizename}`]: Number(value)})}
                    shiftStep={1}
                    step={1}
                    min={0}
                    value={attributes[`breakpoint${sizename}`]}
                />
            )}
            <RangeControl
                label={__('Slides', 'jw')}
                value={attributes[`slidesOn${sizename}`]}
                onChange={(value) => setAttributes({[`slidesOn${sizename}`]: Number(value)})}
                min={1}
                max={10}
            />
            <TextControl
                label={__('Space between slides in px', 'jw')}
                type="number"
                value={attributes[`spaceBetween${sizename}`]}
                onChange={(value) => setAttributes({[`spaceBetween${sizename}`]: Number(value)})}
            />
        </PanelBody>
    );
};

export default SlidesAndResponsive;