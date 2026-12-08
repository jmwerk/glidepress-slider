/**
 * The Settings tab's panels, each with the filter slots of the 2.x panels it took over.
 */
import { PanelBody } from '@wordpress/components';
import { Fragment } from '@wordpress/element';

import { slot } from '../inspector';

export { isTicker } from './conditions';
export { layoutPanel } from './layout';
export { slidesPanel } from './slides';
export { motionPanel } from './motion';
export { controlsPanel } from './controls';
export { morePanel } from './more';
export { StylePanels } from './styles';

/**
 * @param {Object}   props
 * @param {Object[]} props.panels    From the panel builders, in order.
 * @param {Object}   props.slotProps The block's edit props, plus `device`, for the slots.
 * @return {Element[]} A PanelBody per panel with anything to show; Layout opens first.
 */
export function SettingsPanels( { panels, slotProps } ) {
	return panels
		.map( ( panel ) => ( {
			...panel,
			children: [
				...panel.children.filter( Boolean ),
				...panel.slots.flatMap( ( name ) =>
					slot( name, slotProps ).map( ( element, i ) => (
						<Fragment key={ `${ name }-${ i }` }>{ element }</Fragment>
					) ),
				),
			],
		} ) )
		.filter( ( panel ) => panel.children.length > 0 )
		.map( ( panel ) => (
			<PanelBody key={ panel.key } title={ panel.title } initialOpen={ panel.key === 'layout' }>
				{ panel.children }
			</PanelBody>
		) );
}
