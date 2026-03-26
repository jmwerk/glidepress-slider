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
    if (attributes.enableKeyboardNavigation) {
        baseConfig.keyboard = { enabled: true };
    }
    baseConfig.autoHeight = !attributes.hasEqualHeight;

    return JSON.stringify(baseConfig);
};

export default generateJson;