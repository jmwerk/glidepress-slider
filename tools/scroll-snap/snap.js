/**
 * Scroll-snap prototype for ADR 0001: not shipped, not built.
 *
 * Runs the sliders Swiper is overkill for (slide effect, no loop, no autoplay, no
 * add-ons) on the browser's own scrolling. The saved markup is unchanged: the
 * stylesheet's pre-build layout (`.swiper:not(.swiper-initialized)`) already sizes
 * the slides from `--gp-per-view`/`--gp-space`, so the viewport only has to scroll
 * and snap. Arrows, bullets, the keyboard and hidden off-screen slides are wired
 * here. Everything else leaves the slider to view.js.
 *
 * measure.cjs serves it in place of view.js, on a page holding only the sliders it takes.
 */
( () => {
	const CSS = `
.gp-snap>.swiper{overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scrollbar-width:none}
.gp-snap>.swiper::-webkit-scrollbar{display:none}
.gp-snap>.swiper>.swiper-wrapper>.swiper-slide{scroll-snap-align:start;scroll-snap-stop:always}
@media (prefers-reduced-motion:no-preference){.gp-snap>.swiper{scroll-behavior:smooth}}`;

	const BREAKPOINTS = [ 1024, 768 ];

	/**
	 * Whether the scroll-snap runtime covers this slider.
	 *
	 * @param {Object}      config Parsed data-swiper-config.
	 * @param {HTMLElement} root   Block root.
	 * @return {boolean} True to take it.
	 */
	function eligible( config, root ) {
		const declined = [
			'loop',
			'autoplay',
			'marquee',
			'thumbnails',
			'hashNavigation',
			'freeMode',
			'centeredSlides',
			'mousewheel',
			'shuffle',
			'extensions',
			// Peek: its breakout is overflow-runtime.js, which the prototype does not port.
			'watchSlidesProgress',
		];
		return (
			( config.effect ?? 'slide' ) === 'slide' &&
			config.direction !== 'vertical' &&
			( config.paginationType ?? 'bullets' ) === 'bullets' &&
			! declined.some( ( key ) => config[ key ] ) &&
			! root.parentElement.closest( '.glidepress-slider' ) &&
			! root.querySelector( '.glidepress-slider' ) &&
			! root.querySelector( '.wp-block-glidepress-overlay' )
		);
	}

	/**
	 * The step for the current window width, as Swiper's breakpoints resolve it.
	 *
	 * @param {Object} config
	 * @return {number} Slides per click.
	 */
	function groupFor( config ) {
		const width = window.innerWidth;
		const tier = BREAKPOINTS.find( ( min ) => width >= min );
		const params = ( tier && config.breakpoints?.[ tier ] ) || config;
		return Math.max( 1, Number( params.slidesPerGroup ?? config.slidesPerGroup ) || 1 );
	}

	function build( root ) {
		const config = JSON.parse( root.dataset.swiperConfig || '{}' );
		if ( ! eligible( config, root ) ) {
			return false;
		}

		const viewport = root.querySelector( ':scope > .swiper' );
		const slides = [ ...viewport.querySelectorAll( ':scope > .swiper-wrapper > .swiper-slide' ) ];
		const prev = root.querySelector( ':scope > .glidepress-slider__prev' );
		const next = root.querySelector( ':scope > .glidepress-slider__next' );
		const dots = root.querySelector( ':scope > .glidepress-slider__pagination' );
		const rtl = getComputedStyle( viewport ).direction === 'rtl';
		root.classList.add( 'gp-snap' );
		viewport.tabIndex = -1;

		const perView = () =>
			Number( getComputedStyle( root ).getPropertyValue( '--gp-per-view' ) ) || 1;
		const step = () =>
			slides.length > 1
				? Math.abs( slides[ 1 ].offsetLeft - slides[ 0 ].offsetLeft )
				: viewport.clientWidth;
		const last = () => Math.max( 0, slides.length - perView() );
		const index = () => Math.min( last(), Math.round( Math.abs( viewport.scrollLeft ) / step() ) );
		const go = ( i ) => {
			const target = Math.max( 0, Math.min( last(), i ) );
			viewport.scrollTo( { left: ( rtl ? -1 : 1 ) * target * step() } );
		};

		let bullets = [];
		const drawBullets = () => {
			if ( ! dots ) {
				return;
			}
			const count = Math.ceil( last() / groupFor( config ) ) + 1;
			if ( bullets.length === count ) {
				return;
			}
			dots.replaceChildren();
			bullets = Array.from( { length: count }, ( _, i ) => {
				const bullet = document.createElement( 'button' );
				bullet.type = 'button';
				bullet.className = 'swiper-pagination-bullet';
				bullet.setAttribute( 'aria-label', `Go to slide ${ i + 1 }` );
				bullet.addEventListener( 'click', () => go( i * groupFor( config ) ) );
				dots.append( bullet );
				return bullet;
			} );
			dots.classList.add( 'swiper-pagination-bullets', 'swiper-pagination-horizontal' );
		};

		const update = () => {
			const at = index();
			const shown = perView();
			slides.forEach( ( slide, i ) => {
				const visible = i >= at && i < at + shown;
				slide.classList.toggle( 'swiper-slide-active', i === at );
				slide.toggleAttribute( 'inert', ! visible );
				slide.setAttribute( 'aria-hidden', String( ! visible ) );
			} );
			prev?.setAttribute( 'aria-disabled', String( at === 0 ) );
			next?.setAttribute( 'aria-disabled', String( at >= last() ) );
			prev?.classList.toggle( 'swiper-button-disabled', at === 0 );
			next?.classList.toggle( 'swiper-button-disabled', at >= last() );
			drawBullets();
			const active = Math.min( bullets.length - 1, Math.ceil( at / groupFor( config ) ) );
			bullets.forEach( ( bullet, i ) => {
				bullet.classList.toggle( 'swiper-pagination-bullet-active', i === active );
				bullet.toggleAttribute( 'aria-current', i === active );
			} );
		};

		prev?.addEventListener( 'click', () => go( index() - groupFor( config ) ) );
		next?.addEventListener( 'click', () => go( index() + groupFor( config ) ) );

		if ( config.keyboard?.enabled !== false ) {
			root.addEventListener( 'keydown', ( event ) => {
				const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
				const back = rtl ? 'ArrowRight' : 'ArrowLeft';
				if ( event.key === forward || event.key === back ) {
					event.preventDefault();
					go( index() + ( event.key === forward ? 1 : -1 ) * groupFor( config ) );
				}
			} );
		}

		if ( config.allowTouchMove === false ) {
			viewport.style.overflowX = 'hidden';
		}

		let frame = 0;
		viewport.addEventListener(
			'scroll',
			() => {
				cancelAnimationFrame( frame );
				frame = requestAnimationFrame( update );
			},
			{ passive: true },
		);
		new ResizeObserver( () => update() ).observe( viewport );
		update();
		root.dataset.snapReady = 'true';
		return true;
	}

	const style = document.createElement( 'style' );
	style.textContent = CSS;
	document.head.append( style );

	// Wired as each slider nears the viewport, as view.js builds Swiper.
	const roots = [ ...document.querySelectorAll( '.glidepress-slider' ) ].filter(
		( root ) => ! root.parentElement.closest( '.glidepress-slider' ),
	);
	window.glidepressSnapDeclined = 0;
	const observer = new IntersectionObserver(
		( entries ) => {
			for ( const { target, isIntersecting } of entries ) {
				if ( isIntersecting ) {
					observer.unobserve( target );
					window.glidepressSnapDeclined += build( target ) ? 0 : 1;
				}
			}
		},
		{ rootMargin: '200px' },
	);
	roots.forEach( ( root ) => observer.observe( root ) );
} )();
