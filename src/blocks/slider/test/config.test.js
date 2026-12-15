/**
 * Unit tests for the untrusted-config sanitisers.
 */

import {
	normalizeLegacyConfig,
	sanitizeSwiperConfig,
	toColor,
	toLength,
} from '../config';

describe( 'sanitizeSwiperConfig', () => {
	describe( 'prototype pollution', () => {
		it( 'drops a top-level __proto__ key', () => {
			const config = sanitizeSwiperConfig(
				JSON.parse( '{ "__proto__": { "polluted": true } }' ),
			);

			expect( config ).not.toBeNull();
			expect( config.polluted ).toBeUndefined();
			expect( {}.polluted ).toBeUndefined();
			expect(
				Object.prototype.hasOwnProperty.call( config, '__proto__' ),
			).toBe( false );
		} );

		it( 'drops a constructor.prototype payload', () => {
			const config = sanitizeSwiperConfig(
				JSON.parse(
					'{ "constructor": { "prototype": { "polluted": true } } }',
				),
			);

			expect( config ).not.toBeNull();
			expect( {}.polluted ).toBeUndefined();
			expect( config.constructor ).toBe( Object );
		} );

		it( 'ignores a __proto__ nested in breakpoints', () => {
			const config = sanitizeSwiperConfig(
				JSON.parse(
					'{ "breakpoints": { "__proto__": { "slidesPerView": 99 } } }',
				),
			);

			expect( config.breakpoints[ 768 ].slidesPerView ).toBe( 1 );
			expect( ( {} ).slidesPerView ).toBeUndefined();
		} );

		it( 'never lets a payload key survive onto the output', () => {
			const config = sanitizeSwiperConfig( {
				__proto__: { polluted: true },
				evil: 'nope',
				speed: 400,
			} );

			expect( config.evil ).toBeUndefined();
			// Only allowlisted keys are rebuilt from scratch.
			expect( config.speed ).toBe( 400 );
		} );
	} );

	describe( 'unusable input', () => {
		it.each( [
			[ 'null', null ],
			[ 'undefined', undefined ],
			[ 'a string', 'slide' ],
			[ 'a number', 42 ],
			[ 'a boolean', true ],
			[ 'an array', [ 1, 2, 3 ] ],
		] )( 'returns null for %s', ( _label, input ) => {
			expect( sanitizeSwiperConfig( input ) ).toBeNull();
		} );

		it( 'returns a full default config for an empty object', () => {
			const config = sanitizeSwiperConfig( {} );

			expect( config ).toMatchObject( {
				effect: 'slide',
				speed: 300,
				loop: false,
				slidesPerView: 1,
				spaceBetween: 0,
			} );
		} );
	} );

	describe( 'number clamping', () => {
		it( 'clamps speed to its 100–2000 range', () => {
			expect( sanitizeSwiperConfig( { speed: 5 } ).speed ).toBe( 100 );
			expect( sanitizeSwiperConfig( { speed: 9999 } ).speed ).toBe(
				2000,
			);
		} );

		it( 'clamps slidesPerView to its 1–6 range', () => {
			expect(
				sanitizeSwiperConfig( { slidesPerView: 0 } ).slidesPerView,
			).toBe( 1 );
			expect(
				sanitizeSwiperConfig( { slidesPerView: 42 } ).slidesPerView,
			).toBe( 6 );
		} );

		it( 'clamps spaceBetween to its 0–100 range', () => {
			expect(
				sanitizeSwiperConfig( { spaceBetween: -10 } ).spaceBetween,
			).toBe( 0 );
			expect(
				sanitizeSwiperConfig( { spaceBetween: 500 } ).spaceBetween,
			).toBe( 100 );
		} );

		it( 'falls back on a non-numeric value', () => {
			expect(
				sanitizeSwiperConfig( { speed: 'fast' } ).speed,
			).toBe( 300 );
		} );
	} );

	describe( 'effects', () => {
		it( 'falls back to slide for an unknown effect', () => {
			expect( sanitizeSwiperConfig( { effect: 'warp' } ).effect ).toBe(
				'slide',
			);
		} );

		it.each( [ 'fade', 'flip', 'creative' ] )(
			'forces slidesPerView to 1 for the %s effect',
			( effect ) => {
				const config = sanitizeSwiperConfig( {
					effect,
					slidesPerView: 4,
					breakpoints: {
						768: { slidesPerView: 3 },
						1024: { slidesPerView: 5 },
					},
				} );

				expect( config.slidesPerView ).toBe( 1 );
				expect( config.breakpoints[ 768 ].slidesPerView ).toBe( 1 );
				expect( config.breakpoints[ 1024 ].slidesPerView ).toBe( 1 );
			},
		);

		it( 'honours slidesPerView for the slide effect', () => {
			const config = sanitizeSwiperConfig( {
				effect: 'slide',
				slidesPerView: 3,
			} );

			expect( config.slidesPerView ).toBe( 3 );
		} );

		it( 'attaches the matching effect option object', () => {
			expect(
				sanitizeSwiperConfig( { effect: 'fade' } ).fadeEffect,
			).toEqual( { crossFade: true } );
			expect(
				sanitizeSwiperConfig( { effect: 'flip' } ).flipEffect,
			).toEqual( { slideShadows: false } );
			expect(
				sanitizeSwiperConfig( { effect: 'creative' } ).creativeEffect,
			).toBeDefined();
		} );
	} );

	describe( 'marquee', () => {
		it( 'forces a looping, undraggable row with a pause button', () => {
			const config = sanitizeSwiperConfig( {
				marquee: { speed: 3000 },
				loop: false,
				autoplay: { delay: 9000 },
			} );

			expect( config.marquee ).toEqual( { speed: 3000 } );
			expect( config.loop ).toBe( true );
			expect( config.allowTouchMove ).toBe( false );
			expect( config.autoplay ).toMatchObject( {
				delay: 0,
				pauseOnMouseEnter: true,
				showPauseButton: true,
			} );
		} );

		it( 'keeps reverse only when it is on', () => {
			expect(
				sanitizeSwiperConfig( { marquee: { speed: 3000, reverse: true } } ).marquee,
			).toEqual( { speed: 3000, reverse: true } );
			expect(
				sanitizeSwiperConfig( { marquee: { speed: 3000, reverse: 'yes' } } ).marquee,
			).toEqual( { speed: 3000 } );
		} );

		it( 'leaves the pause button off when the author turned it off', () => {
			const config = sanitizeSwiperConfig( {
				marquee: { speed: 3000 },
				autoplay: { showPauseButton: false },
			} );

			expect( config.autoplay.showPauseButton ).toBe( false );
		} );

		it( 'steps one slide at a time whatever group was saved', () => {
			const config = sanitizeSwiperConfig( {
				marquee: { speed: 3000 },
				slidesPerView: 3,
				slidesPerGroup: 3,
				breakpoints: {
					768: { slidesPerView: 3, slidesPerGroup: 3 },
					1024: { slidesPerView: 4, slidesPerGroup: 2 },
				},
			} );

			expect( config.slidesPerGroup ).toBe( 1 );
			expect( config.breakpoints[ 768 ].slidesPerGroup ).toBe( 1 );
			expect( config.breakpoints[ 1024 ].slidesPerGroup ).toBe( 1 );
			// The row itself is kept.
			expect( config.breakpoints[ 1024 ].slidesPerView ).toBe( 4 );
		} );

		it( 'clamps the speed', () => {
			expect(
				sanitizeSwiperConfig( { marquee: { speed: 5 } } ).marquee.speed,
			).toBe( 1000 );
			expect(
				sanitizeSwiperConfig( { marquee: { speed: 'fast' } } ).marquee.speed,
			).toBe( 4000 );
		} );

		it( 'is ignored for a non-slide effect or a non-object value', () => {
			expect(
				'marquee' in sanitizeSwiperConfig( { effect: 'fade', marquee: {} } ),
			).toBe( false );
			expect( 'marquee' in sanitizeSwiperConfig( { marquee: true } ) ).toBe(
				false,
			);
		} );
	} );

	describe( 'thumbnails', () => {
		it( 'passes through only as a real true', () => {
			expect( sanitizeSwiperConfig( { thumbnails: true } ).thumbnails ).toBe(
				true,
			);
			expect( 'thumbnails' in sanitizeSwiperConfig( {} ) ).toBe( false );
			expect(
				'thumbnails' in sanitizeSwiperConfig( { thumbnails: { a: 1 } } ),
			).toBe( false );
		} );
	} );

	describe( 'loopAdditionalSlides', () => {
		it( 'is absent without loop', () => {
			const config = sanitizeSwiperConfig( {
				watchSlidesProgress: true,
				loopAdditionalSlides: 2,
			} );

			expect( 'loopAdditionalSlides' in config ).toBe( false );
		} );

		it( 'is absent without watchSlidesProgress', () => {
			const config = sanitizeSwiperConfig( {
				loop: true,
				loopAdditionalSlides: 2,
			} );

			expect( 'loopAdditionalSlides' in config ).toBe( false );
		} );

		it( 'appears only when loop and watchSlidesProgress are both on', () => {
			const config = sanitizeSwiperConfig( {
				loop: true,
				watchSlidesProgress: true,
				loopAdditionalSlides: 2,
			} );

			expect( config.loopAdditionalSlides ).toBe( 2 );
		} );

		it( 'defaults to 1 and clamps to 0–3', () => {
			const base = { loop: true, watchSlidesProgress: true };

			expect(
				sanitizeSwiperConfig( base ).loopAdditionalSlides,
			).toBe( 1 );
			expect(
				sanitizeSwiperConfig( { ...base, loopAdditionalSlides: 9 } )
					.loopAdditionalSlides,
			).toBe( 3 );
			expect(
				sanitizeSwiperConfig( { ...base, loopAdditionalSlides: 0 } )
					.loopAdditionalSlides,
			).toBe( 0 );
		} );
	} );

	describe( 'autoplay', () => {
		it( 'accepts only plain CSS lengths as a height', () => {
			expect( toLength( ' 60VH ' ) ).toBe( '60vh' );
			expect( toLength( '480px' ) ).toBe( '480px' );
			expect( toLength( '12.50rem' ) ).toBe( '12.5rem' );
			expect( toLength( '50' ) ).toBe( '' );
			expect( toLength( 'calc(1px)' ) ).toBe( '' );
			expect( toLength( '1px;color:red' ) ).toBe( '' );
			expect( toLength( undefined ) ).toBe( '' );
		} );

		it( 'passes namespaced extension options through as fresh plain data', () => {
			const raw = JSON.parse(
				'{"extensions":{"acme/zoom":{"scale":1.2,"__proto__":{"polluted":true},' +
					'"list":[1,"a",{"constructor":1,"ok":true}]},"Bad Name":{"x":1},"acme/flag":true}}',
			);
			const { extensions } = sanitizeSwiperConfig( raw );

			expect( extensions ).toEqual( {
				'acme/zoom': { scale: 1.2, list: [ 1, 'a', { ok: true } ] },
				'acme/flag': true,
			} );
			expect( Object.getPrototypeOf( extensions[ 'acme/zoom' ] ) ).toBe(
				Object.prototype,
			);
			expect( {}.polluted ).toBeUndefined();
			expect( sanitizeSwiperConfig( { extensions: [] } ) ).not.toHaveProperty(
				'extensions',
			);
		} );

		it( 'keeps random order only when it is switched on', () => {
			expect( sanitizeSwiperConfig( { shuffle: true } ).shuffle ).toBe( true );
			expect( sanitizeSwiperConfig( { shuffle: 'true' } ) ).not.toHaveProperty( 'shuffle' );
		} );

		it( 'keeps slide links only when they are switched on', () => {
			expect( sanitizeSwiperConfig( { hashNavigation: true } ).hashNavigation ).toBe( true );
			expect( sanitizeSwiperConfig( { hashNavigation: 1 } ) ).not.toHaveProperty(
				'hashNavigation',
			);
		} );

		it( 'keeps the reduced-motion opt-in only when it is true', () => {
			expect(
				sanitizeSwiperConfig( { autoplay: { reducedMotion: true } } ).autoplay
					.reducedMotion,
			).toBe( true );
			expect(
				sanitizeSwiperConfig( { autoplay: { reducedMotion: 'yes' } } ).autoplay,
			).not.toHaveProperty( 'reducedMotion' );
			expect(
				sanitizeSwiperConfig( {
					marquee: { speed: 4000 },
					autoplay: { reducedMotion: true },
				} ).autoplay,
			).not.toHaveProperty( 'reducedMotion' );
		} );

		it( 'keeps the countdown only when it is true, and never for a ticker', () => {
			expect(
				sanitizeSwiperConfig( { autoplay: { countdown: true } } ).autoplay.countdown,
			).toBe( true );
			expect(
				sanitizeSwiperConfig( { autoplay: { countdown: 'yes' } } ).autoplay,
			).not.toHaveProperty( 'countdown' );
			expect(
				sanitizeSwiperConfig( {
					marquee: { speed: 4000 },
					autoplay: { countdown: true },
				} ).autoplay,
			).not.toHaveProperty( 'countdown' );
		} );

		it( 'keeps slow zoom only when it is true, and never for a ticker', () => {
			expect( sanitizeSwiperConfig( { autoplay: { zoom: true } } ).autoplay.zoom ).toBe( true );
			expect( sanitizeSwiperConfig( { autoplay: { zoom: 1 } } ).autoplay ).not.toHaveProperty(
				'zoom',
			);
			expect(
				sanitizeSwiperConfig( { marquee: { speed: 4000 }, autoplay: { zoom: true } } ).autoplay,
			).not.toHaveProperty( 'zoom' );
		} );

		it( 'is absent when raw.autoplay is falsy', () => {
			expect( sanitizeSwiperConfig( {} ).autoplay ).toBeUndefined();
		} );

		it( 'clamps the delay to 500–10000', () => {
			expect(
				sanitizeSwiperConfig( { autoplay: { delay: 10 } } ).autoplay
					.delay,
			).toBe( 500 );
			expect(
				sanitizeSwiperConfig( { autoplay: { delay: 99999 } } ).autoplay
					.delay,
			).toBe( 10000 );
		} );

		it( 'defaults the delay to 5000', () => {
			expect(
				sanitizeSwiperConfig( { autoplay: {} } ).autoplay.delay,
			).toBe( 5000 );
		} );

		it( 'defaults showPauseButton to true', () => {
			expect(
				sanitizeSwiperConfig( { autoplay: {} } ).autoplay
					.showPauseButton,
			).toBe( true );
		} );

		it( 'honours an explicit showPauseButton false', () => {
			expect(
				sanitizeSwiperConfig( {
					autoplay: { showPauseButton: false },
				} ).autoplay.showPauseButton,
			).toBe( false );
		} );

		it( 'coerces a non-boolean showPauseButton to the default', () => {
			expect(
				sanitizeSwiperConfig( {
					autoplay: { showPauseButton: 'nope' },
				} ).autoplay.showPauseButton,
			).toBe( true );
		} );
	} );

	describe( 'allowTouchMove', () => {
		it( 'defaults to true when absent', () => {
			expect( sanitizeSwiperConfig( {} ).allowTouchMove ).toBe( true );
		} );

		it( 'honours an explicit false', () => {
			expect(
				sanitizeSwiperConfig( { allowTouchMove: false } ).allowTouchMove,
			).toBe( false );
		} );

		it( 'coerces a non-boolean back to the default', () => {
			expect(
				sanitizeSwiperConfig( { allowTouchMove: 'nope' } ).allowTouchMove,
			).toBe( true );
		} );
	} );

	describe( 'paginationType', () => {
		it( 'defaults to bullets when absent', () => {
			expect( sanitizeSwiperConfig( {} ).paginationType ).toBe(
				'bullets',
			);
		} );

		it.each( [ 'bullets', 'fraction', 'progressbar' ] )(
			'honours the known %s type',
			( type ) => {
				expect(
					sanitizeSwiperConfig( { paginationType: type } )
						.paginationType,
				).toBe( type );
			},
		);

		it( 'falls back to bullets for an unknown type', () => {
			expect(
				sanitizeSwiperConfig( { paginationType: 'spiral' } )
					.paginationType,
			).toBe( 'bullets' );
		} );
	} );

	describe( 'breakpoints', () => {
		it( 'always builds both the 768 and 1024 tiers', () => {
			const config = sanitizeSwiperConfig( {} );

			expect( Object.keys( config.breakpoints ) ).toEqual( [
				'768',
				'1024',
			] );
		} );

		// The same table is in RenderTest: the layout PHP paints first must be the one Swiper builds.
		it.each( [
			[
				'a fraction and no breakpoints',
				{ slidesPerView: 2.5, spaceBetween: 20 },
				[ [ 2, 20 ], [ 2, 20 ], [ 2, 20 ] ],
			],
			[
				'lengths and booleans',
				{
					slidesPerView: '3px',
					spaceBetween: '12.7',
					breakpoints: { 1024: { slidesPerView: true, spaceBetween: true } },
				},
				[ [ 3, 12 ], [ 3, 12 ], [ 1, 0 ] ],
			],
			[
				'a missing desktop tier',
				{ slidesPerView: 1, breakpoints: { 768: { slidesPerView: 2, spaceBetween: 30 } } },
				[ [ 1, 0 ], [ 2, 30 ], [ 2, 30 ] ],
			],
		] )( 'reads %s as Render::layout() does', ( _, raw, expected ) => {
			const config = sanitizeSwiperConfig( raw );
			const tiers = [ config, config.breakpoints[ 768 ], config.breakpoints[ 1024 ] ];

			expect( tiers.map( ( t ) => [ t.slidesPerView, t.spaceBetween ] ) ).toEqual( expected );
		} );

		it( 'survives a non-object breakpoints value', () => {
			expect(
				sanitizeSwiperConfig( { breakpoints: 'nope' } ).breakpoints[
					768
				],
			).toEqual( {
				slidesPerView: 1,
				slidesPerGroup: 1,
				spaceBetween: 0,
			} );
		} );
	} );

	describe( 'slidesPerGroup', () => {
		it( 'defaults to advancing one slide at a time', () => {
			const config = sanitizeSwiperConfig( { slidesPerView: 3 } );

			expect( config.slidesPerGroup ).toBe( 1 );
			expect( config.breakpoints[ 1024 ].slidesPerGroup ).toBe( 1 );
		} );

		it( 'honours a group within slidesPerView', () => {
			const config = sanitizeSwiperConfig( {
				slidesPerView: 3,
				slidesPerGroup: 3,
				breakpoints: { 1024: { slidesPerView: 4, slidesPerGroup: 2 } },
			} );

			expect( config.slidesPerGroup ).toBe( 3 );
			expect( config.breakpoints[ 1024 ].slidesPerGroup ).toBe( 2 );
		} );

		it( 'caps the group at that tier’s slidesPerView', () => {
			const config = sanitizeSwiperConfig( {
				slidesPerView: 2,
				slidesPerGroup: 6,
				breakpoints: { 768: { slidesPerView: 3, slidesPerGroup: 99 } },
			} );

			expect( config.slidesPerGroup ).toBe( 2 );
			expect( config.breakpoints[ 768 ].slidesPerGroup ).toBe( 3 );
		} );

		it( 'clamps a below-range or non-numeric group to 1', () => {
			expect(
				sanitizeSwiperConfig( { slidesPerView: 4, slidesPerGroup: 0 } )
					.slidesPerGroup,
			).toBe( 1 );
			expect(
				sanitizeSwiperConfig( {
					slidesPerView: 4,
					slidesPerGroup: 'two',
				} ).slidesPerGroup,
			).toBe( 1 );
		} );

		it.each( [ 'fade', 'flip', 'creative' ] )(
			'pins the group to 1 for the %s effect',
			( effect ) => {
				const config = sanitizeSwiperConfig( {
					effect,
					slidesPerView: 4,
					slidesPerGroup: 4,
					breakpoints: {
						1024: { slidesPerView: 4, slidesPerGroup: 4 },
					},
				} );

				expect( config.slidesPerGroup ).toBe( 1 );
				expect( config.breakpoints[ 1024 ].slidesPerGroup ).toBe( 1 );
			},
		);
	} );
} );

describe( 'sanitizeSwiperConfig: centring, free scrolling, wheel paging', () => {
	it( 'keeps each only when it is true', () => {
		const config = sanitizeSwiperConfig( {
			centeredSlides: true,
			freeMode: true,
			mousewheel: true,
		} );
		expect( config.centeredSlides ).toBe( true );
		expect( config.freeMode ).toEqual( { enabled: true } );
		expect( config.mousewheel ).toEqual( { forceToAxis: true, releaseOnEdges: true } );

		const loose = sanitizeSwiperConfig( {
			centeredSlides: 'yes',
			freeMode: { enabled: true, momentumRatio: 100 },
			mousewheel: { eventsTarget: 'body' },
		} );
		expect( loose ).not.toHaveProperty( 'centeredSlides' );
		expect( loose ).not.toHaveProperty( 'freeMode' );
		expect( loose ).not.toHaveProperty( 'mousewheel' );
	} );

	it( 'centres and glides only a sliding row, but pages any effect by wheel', () => {
		const config = sanitizeSwiperConfig( {
			effect: 'fade',
			centeredSlides: true,
			freeMode: true,
			mousewheel: true,
		} );
		expect( config ).not.toHaveProperty( 'centeredSlides' );
		expect( config ).not.toHaveProperty( 'freeMode' );
		expect( config.mousewheel ).toBeDefined();
	} );

	it( 'gives a ticker none of them', () => {
		const config = sanitizeSwiperConfig( {
			marquee: { speed: 4000 },
			centeredSlides: true,
			freeMode: true,
			mousewheel: true,
		} );
		expect( config ).not.toHaveProperty( 'centeredSlides' );
		expect( config ).not.toHaveProperty( 'freeMode' );
		expect( config ).not.toHaveProperty( 'mousewheel' );
	} );
} );

describe( 'sanitizeSwiperConfig: vertical', () => {
	it( 'pages a sliding row up and down at a fixed height, without peeking', () => {
		const config = sanitizeSwiperConfig( {
			direction: 'vertical',
			autoHeight: true,
			loop: true,
			watchSlidesProgress: true,
			loopAdditionalSlides: 1,
		} );
		expect( config.direction ).toBe( 'vertical' );
		expect( config.autoHeight ).toBe( false );
		expect( config ).not.toHaveProperty( 'watchSlidesProgress' );
		expect( config ).not.toHaveProperty( 'loopAdditionalSlides' );
	} );

	it( 'ignores any other direction, another effect and a ticker', () => {
		expect( sanitizeSwiperConfig( { direction: 'diagonal' } ) ).not.toHaveProperty( 'direction' );
		expect( sanitizeSwiperConfig( { direction: 'vertical', effect: 'fade' } ) ).not.toHaveProperty(
			'direction',
		);
		expect(
			sanitizeSwiperConfig( { direction: 'vertical', marquee: { speed: 4000 } } ),
		).not.toHaveProperty( 'direction' );
	} );
} );

describe( 'toColor', () => {
	it.each( [
		[ '#fff', '#fff' ],
		[ '#ffffff', '#ffffff' ],
		[ '#ffffffff', '#ffffffff' ],
		[ 'rgb(1, 2, 3)', 'rgb(1, 2, 3)' ],
		[ 'rgba(1, 2, 3, 0.5)', 'rgba(1, 2, 3, 0.5)' ],
		[ 'hsl(120, 50%, 50%)', 'hsl(120, 50%, 50%)' ],
		[ 'hsla(120, 50%, 50%, 0.5)', 'hsla(120, 50%, 50%, 0.5)' ],
		[ 'var(--brand)', 'var(--brand)' ],
		[ '  #abc  ', '#abc' ],
	] )( 'accepts %s', ( input, expected ) => {
		expect( toColor( input, 'fallback' ) ).toBe( expected );
	} );

	it.each( [
		[ 'a CSS-injection url', 'red; background:url(x)' ],
		[ 'a style-tag break-out', '</style>' ],
		[ 'a semicolon smuggle', '#fff; color: red' ],
		[ 'a named colour', 'red' ],
		[ 'an expression', 'expression(alert(1))' ],
		[ 'an empty string', '' ],
		[ 'a non-string', 123 ],
		[ 'null', null ],
	] )( 'rejects %s and returns the fallback', ( _label, input ) => {
		expect( toColor( input, 'fallback' ) ).toBe( 'fallback' );
	} );
} );

describe( 'normalizeLegacyConfig', () => {
	it( 'seeds both 768 and 1024 tiers from the widest legacy breakpoint', () => {
		const wide = { slidesPerView: 3, spaceBetween: 40 };
		const result = normalizeLegacyConfig( {
			breakpoints: {
				576: { slidesPerView: 1 },
				1400: wide,
			},
		} );

		expect( result.breakpoints[ 768 ] ).toBe( wide );
		expect( result.breakpoints[ 1024 ] ).toBe( wide );
	} );

	it( 'preserves the other top-level keys', () => {
		const result = normalizeLegacyConfig( {
			effect: 'fade',
			speed: 400,
			breakpoints: { 1000: { slidesPerView: 2 } },
		} );

		expect( result.effect ).toBe( 'fade' );
		expect( result.speed ).toBe( 400 );
	} );

	it( 'falls back to empty tiers when breakpoints is missing', () => {
		const result = normalizeLegacyConfig( {} );

		expect( result.breakpoints ).toEqual( { 768: {}, 1024: {} } );
	} );

	it.each( [
		[ 'a non-object breakpoints', { breakpoints: 'nope' } ],
		[ 'a null breakpoints', { breakpoints: null } ],
		[ 'an empty breakpoints', { breakpoints: {} } ],
		[ 'non-numeric breakpoint keys', { breakpoints: { auto: {} } } ],
	] )( 'does not throw on %s', ( _label, input ) => {
		expect( () => normalizeLegacyConfig( input ) ).not.toThrow();
		expect( normalizeLegacyConfig( input ).breakpoints ).toEqual( {
			768: {},
			1024: {},
		} );
	} );
} );
