const { __ } = wp.i18n;
const { registerBlockType } = wp.blocks;
import Edit from './edit';
import SliderSave from '../../components/SliderSave';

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
    edit: Edit,
    save: SliderSave,
});