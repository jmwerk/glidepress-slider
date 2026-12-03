import { registerBlockType } from '@wordpress/blocks';
import { InnerBlocks } from '@wordpress/block-editor';

import './editor.scss';
import metadata from './block.json';
import Edit from './edit';

registerBlockType( metadata.name, {
	edit: Edit,
	// Dynamic: PHP renders the template once per post. Only the template is
	// stored, so the markup never goes stale against the posts it shows.
	save: () => <InnerBlocks.Content />,
} );
