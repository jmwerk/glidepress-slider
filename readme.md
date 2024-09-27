# GlidePress Slider Plugin

## Overview

GlidePress Slider is a powerful and flexible WordPress plugin that adds a customizable Slider block to the block editor.
Built on top of the popular Swiper.js library, it offers a robust solution for creating responsive sliders in your
WordPress content.

## Features

- Fully Integrated with Block Editor: Seamlessly works within the WordPress block editor.
- Responsive Design: Customizable settings for mobile and desktop views.
- Multiple Transition Effects: Includes slide, fade, flip, and creative transition effects.
- Customizable Navigation: Options for arrows and pagination with adjustable styles.
- Autoplay and Loop: Ability to set up automatic sliding and continuous looping.
- Accessibility Features: Keyboard navigation and ARIA labels for better usability.
- Equal Height Slides: Option to maintain consistent slide heights.
- Overflow Effect: Creates a unique 3D-like effect with visible neighboring slides.
- Dynamic Scaling: Slider container and slides scale dynamically based on active slide height.

## Installation

1. Clone this repository into your WordPress plugins directory:
   ```
   git clone git@bitbucket.org:adlit/glidepress-slider.gitwp-content/plugins/glidepress-slider
   ```
2. Navigate to the plugin directory:
   ```
   cd wp-content/plugins/glidepress-slider
   ```
3. Install dependencies:
   ```
   npm install
   ```
4. Build the plugin assets:
   ```
   npm run build
   ```
5. Activate the plugin through the WordPress admin interface.

## Usage

1. In the Block editor, add a new block and search for "Slider".
2. Add "Slide" blocks within the Slider block.
3. Customize the slider settings in the block sidebar.
4. Add your desired content to each slide.

## Development

### Prerequisites

- Node.js (v16 or later)
- npm

### Scripts

- `npm run build`: Build the production assets.
- `npm run start`: Watch for changes and rebuild assets.
- `npm run lint-js`: Lint JavaScript files.
- `npm run lint-styles`: Lint SCSS files.

## Changelog

### 1.0.2

- Implemented dynamic scaling for slider container and slides
- Added bidirectional scaling for slides shorter or taller than the active slide
- Improved visual appeal and responsiveness of the slider
- Enhanced transitions between slides of varying heights

### 1.0.1

- Improved error handling and file inclusion checks
- Enhanced compatibility with different WordPress setups
- Fixed issues with missing build files
- Updated webpack configuration for better performance

### 1.0.0

- Initial release

## License

This project is licensed under the ISC License.

## Acknowledgements

- [Swiper](https://swiperjs.com/) - The core slider library used in this plugin.
- [WordPress](https://wordpress.org/) - The content management system this plugin is built for.