/**
 * Every experimental WordPress component the editor UI uses, re-exported under
 * its plain name. The plugin supports WordPress 6.6+, where none of these has a
 * stable export yet; when one graduates, only this file changes.
 */
import * as blockEditor from '@wordpress/block-editor';
import { useDispatch } from '@wordpress/data';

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

/**
 * Make the next change part of the previous undo step. Unstable in every
 * supported version; a no-op where the action is missing.
 *
 * @return {() => void} The marker.
 */
export function useMarkNotPersistent() {
	const { __unstableMarkNextChangeAsNotPersistent: mark } =
		useDispatch( blockEditor.store ) ?? {};
	return mark ?? ( () => {} );
}
