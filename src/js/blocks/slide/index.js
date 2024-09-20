const { __ } = wp.i18n;
const { registerBlockType } = wp.blocks;
const { InnerBlocks } = wp.blockEditor;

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
                        ['core/paragraph', { placeholder: __('Add content here...', 'jw') }]
                    ]]
                ]}
            />
        </div>
    ),
    save: () => (
        <div className="jw-slide swiper-slide">
            <InnerBlocks.Content />
        </div>
    ),
});