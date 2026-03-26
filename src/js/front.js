// Import Swiper with all modules included
import Swiper from 'swiper/bundle';

// Main initialization
document.addEventListener('DOMContentLoaded', initSliders);

function initSliders() {
    document.querySelectorAll('.jw-slider').forEach(initializeSlider);
}

function debounce(fn, delay = 150) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

function initializeSlider(slider) {
    let config;
    try {
        config = JSON.parse(slider.dataset.config || '{}');
    } catch (e) {
        console.error('GlidePress Slider: Invalid config JSON on slider element', e);
        config = {};
    }
    const swiperConfig = createSwiperConfig(slider, config);
    new Swiper(slider, swiperConfig);
}

function initializeOverflowScaling(swiperInstance) {
    const scaleAndAlignSlides = () => {
        const activeIndex = swiperInstance.activeIndex;
        const slidesPerView = swiperInstance.params.slidesPerView;
        const containerHeight = swiperInstance.el.clientHeight;
        const activeSlide = swiperInstance.slides[activeIndex];
        const activeSlideHeight = activeSlide.clientHeight;

        // Calculate container scale
        const containerScale = containerHeight / activeSlideHeight;
        swiperInstance.el.style.transform = `scale(${containerScale})`;

        swiperInstance.slides.forEach((slide, index) => {
            const isBeforeActive = index < activeIndex;
            const isAfterActive = index >= activeIndex + slidesPerView;

            const slideHeight = slide.clientHeight;
            // Calculate scale factor, allowing both scaling up and down
            const slideScale = activeSlideHeight / slideHeight;

            if (index !== activeIndex) {
                // Apply combined scale transformation (container scale * slide scale)
                slide.style.transform = `scale(${slideScale / containerScale})`;

                // Apply alignment classes
                slide.classList.remove('align-left', 'align-right');
                if (isBeforeActive) {
                    slide.classList.add('align-right');
                } else if (isAfterActive) {
                    slide.classList.add('align-left');
                }
            } else {
                // Active slide should only be affected by container scale
                slide.style.transform = `scale(${1 / containerScale})`;
                slide.classList.remove('align-left', 'align-right');
            }
        });

        // Update swiper height to match active slide
        swiperInstance.el.style.height = `${activeSlideHeight}px`;
    };

    // Scale and align slides on init, after transition, and on window resize
    scaleAndAlignSlides();
    swiperInstance.on('slideChangeTransitionEnd', scaleAndAlignSlides);
    window.addEventListener('resize', debounce(scaleAndAlignSlides));
}

function createSwiperConfig(slider, config) {
    const prev = slider.querySelector('.swiper-button-prev');
    const next = slider.querySelector('.swiper-button-next');
    const pagination = slider.querySelector('.swiper-pagination');

    const swiperConfig = {
        ...createPaginationConfig(pagination),
        ...createNavigationConfig(prev, next),
        ...config,
        on: {
            slideChange: updateSlideAria,
        },
    };

    if (config.effect !== 'slide') {
        swiperConfig.slidesPerView = 1;
        swiperConfig.breakpoints = {};
    }

    if (slider.classList.contains('jw-slider--overflow')) {
        Object.assign(swiperConfig, createOverflowConfig());
    }

    handleReducedMotion(slider, swiperConfig);

    return {
        ...swiperConfig,
        on: {
            ...swiperConfig.on,
            init: function () {
                updateSlideAria.call(this);
                if (slider.classList.contains('jw-slider--overflow')) {
                    initializeOverflowScaling(this);
                }
                if (slider.classList.contains('jw-slider--equal-height')) {
                    initializeEqualHeight(slider, this);
                }
            },
        },
    };
}

function createPaginationConfig(pagination) {
    return pagination ? {
        pagination: {
            el: pagination,
            clickable: true,
            renderBullet: (index, className) =>
                `<span class="${className}" role="tab" aria-label="Go to slide ${index + 1}"></span>`,
        },
    } : {};
}

function createNavigationConfig(prev, next) {
    return (prev && next) ? {
        navigation: {
            nextEl: next,
            prevEl: prev,
        },
    } : {};
}

function createOverflowConfig() {
    return {
        slidesPerView: 'auto',
        centeredSlides: true,
        slideToClickedSlide: true,
        watchSlidesProgress: true,
    };
}

function handleReducedMotion(slider, config) {
    if (slider.dataset.reducedMotion === 'reduce') {
        config.speed = 0;
        config.autoplay = false;
    }
}

function initializeEqualHeight(slider, swiperInstance) {
    const equalizeSlideHeights = () => {
        const slides = slider.querySelectorAll('.swiper-slide');
        const maxHeight = Math.max(...Array.from(slides, slide => {
            slide.style.height = 'auto';
            return slide.offsetHeight;
        }));

        slides.forEach(slide => slide.style.height = `${maxHeight}px`);
        swiperInstance.update();
    };

    equalizeSlideHeights();
    window.addEventListener('resize', debounce(equalizeSlideHeights));
}

function updateSlideAria() {
    this.slides.forEach((slide, index) => {
        slide.setAttribute('role', 'tabpanel');
        slide.setAttribute('aria-label', `Slide ${index + 1}`);
        slide.setAttribute('aria-hidden', String(index !== this.activeIndex));
    });
}
