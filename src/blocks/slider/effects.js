/**
 * The Swiper modules behind the non-default effects, split out of view.js so
 * only a slider that uses one downloads them. Loaded through features.js.
 */

import { EffectCreative, EffectFade, EffectFlip } from 'swiper/modules';

export const EFFECT_MODULES = {
	fade: EffectFade,
	flip: EffectFlip,
	creative: EffectCreative,
};
