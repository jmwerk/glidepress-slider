<?php
/**
 * Helper for building throwaway plugin directories.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

/**
 * Creates temporary directories shaped like an installed copy of the plugin.
 *
 * Both classes under test read their own files — build/blocks/*, patterns/* —
 * and skip quietly when those are absent. One installed copy of the plugin can
 * only ever demonstrate one of those outcomes, so the guard branches are
 * exercised by pointing a second instance at a directory made here.
 */
trait TempPluginDir {

	/**
	 * Directories created by this test, removed on tear down.
	 *
	 * @var string[]
	 */
	private $temp_plugin_dirs = [];

	/**
	 * Create an empty plugin directory.
	 *
	 * @return string Absolute path, with a trailing slash.
	 */
	protected function make_plugin_dir(): string {
		$path = get_temp_dir() . uniqid( 'glidepress-test-', true ) . '/';

		mkdir( $path, 0777, true );
		$this->temp_plugin_dirs[] = $path;

		return $path;
	}

	/**
	 * Write a file into a temporary directory, creating parent directories.
	 *
	 * @param string $base     Directory from {@see make_plugin_dir()}.
	 * @param string $relative Path relative to that directory.
	 * @param string $contents File contents.
	 * @return string Absolute path to the written file.
	 */
	protected function write_plugin_file( string $base, string $relative, string $contents ): string {
		$path = $base . $relative;

		if ( ! is_dir( dirname( $path ) ) ) {
			mkdir( dirname( $path ), 0777, true );
		}

		file_put_contents( $path, $contents );

		return $path;
	}

	/**
	 * Remove every directory this test created.
	 *
	 * @return void
	 */
	protected function remove_plugin_dirs(): void {
		foreach ( $this->temp_plugin_dirs as $path ) {
			$entries = new RecursiveIteratorIterator(
				new RecursiveDirectoryIterator( $path, FilesystemIterator::SKIP_DOTS ),
				RecursiveIteratorIterator::CHILD_FIRST
			);

			foreach ( $entries as $entry ) {
				if ( $entry->isDir() ) {
					rmdir( $entry->getPathname() );
					continue;
				}

				unlink( $entry->getPathname() );
			}

			rmdir( $path );
		}

		$this->temp_plugin_dirs = [];
	}
}
