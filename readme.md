# GlidePress Slider Plugin

## Overview

GlidePress Slider is a powerful and flexible WordPress plugin that adds a customizable Slider block to the block editor. Built on top of the popular Swiper.js library, it offers a robust solution for creating responsive sliders in your WordPress content.

## Features

- **Fully Integrated with Block Editor**: Seamlessly works within the WordPress block editor.
- **Responsive Design**: Customizable settings for mobile and desktop views.
- **Multiple Transition Effects**: Includes slide, fade, flip, and creative transition effects.
- **Customizable Navigation**: Options for arrows and pagination with adjustable styles.
- **Autoplay and Loop**: Ability to set up automatic sliding and continuous looping.
- **Accessibility Features**: Keyboard navigation and ARIA labels for better usability.
- **Equal Height Slides**: Option to maintain consistent slide heights.
- **Overflow Effect**: Creates a unique 3D-like effect with visible neighboring slides.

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

### Project Structure

- `src/js/blocks/slide/index.js`: Slide block registration and functionality.
- `src/js/blocks/slider/index.js`: Main slider block registration.
- `src/js/blocks/slider/edit.js`: Edit component for the slider block.
- `src/js/components/SliderPreview.js`: Preview component for the slider in the editor.
- `src/js/components/SliderSave.js`: Save component for the slider block.
- `src/js/components/SlidesAndResponsive.js`: Component for responsive settings UI.
- `src/js/utils/generateJson.js`: Utility function to generate Swiper configuration.
- `src/scss/editor.scss`: Editor-specific styles.
- `src/scss/front.scss`: Frontend styles.

## Customization

The slider can be extensively customized through the Block Editor sidebar. Options include:

- Transition effects
- Number of slides per view
- Spacing between slides
- Autoplay settings
- Navigation and pagination styles
- Accessibility options

## Browser Support

This plugin is compatible with modern browsers that support ES6+ JavaScript and CSS3.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the ISC License.

## Acknowledgements

- [Swiper](https://swiperjs.com/) - The core slider library used in this plugin.
- [WordPress](https://wordpress.org/) - The content management system this plugin is built for.

## Changelog

### 1.1.0
- Refactored codebase into a more modular structure
- Improved code organization and maintainability
- Updated readme with new project structure and development information

### 1.0.0
- Initial release