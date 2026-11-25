/**
 * Every experimental WordPress component the editor UI uses, re-exported under
 * its plain name. The plugin supports WordPress 6.5+, where none of these has a
 * stable export yet; when one graduates, only this file changes.
 */
import * as blockEditor from '@wordpress/block-editor';

export {
	__experimentalNumberControl as NumberControl,
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOption as ToggleGroupControlOption,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalToolsPanelItem as ToolsPanelItem,
	__experimentalUnitControl as UnitControl,
	__experimentalParseQuantityAndUnitFromRawValue as parseQuantityAndUnitFromRawValue,
} from '@wordpress/components';
export {
	__experimentalBlockAlignmentMatrixControl as BlockAlignmentMatrixControl,
	__experimentalBlockPatternsList as BlockPatternsList,
} from '@wordpress/block-editor';

// Stable since WordPress 6.8, which logs a deprecation for the old name.
export const LinkControl =
	blockEditor.LinkControl ?? blockEditor.__experimentalLinkControl;
