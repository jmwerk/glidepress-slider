import { registerBlockType } from '@wordpress/blocks';
import metadata from './block.json';
import Edit from './edit';
import { ksesStripped } from '../slider/kses-stripped';
import Save from './save';

registerBlockType( metadata.name, {
	edit: Edit,
	save: Save,
	// A slide an author saved before includes/Kses.php lost aria-roledescription.
	deprecated: [
		{
			attributes: metadata.attributes,
			supports: metadata.supports,
			save: ksesStripped( Save ),
		},
	],
} );
