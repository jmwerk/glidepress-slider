# WordPress Gutenberg Slider Plugin

## Overview

This WordPress plugin adds a customizable Slider block to the Gutenberg editor. Built on top of the popular Swiper.js library, it offers a powerful and flexible solution for creating responsive sliders in your WordPress content.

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
   git clone git@bitbucket.org:adlit/gutenberg-swiper.gitwp-content/plugins/wordpress-gutenberg-slider
   ```
2. Navigate to the plugin directory:
   ```
   cd wp-content/plugins/wordpress-gutenberg-slider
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

1. In the Gutenberg editor, add a new block and search for "Slider".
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

- `src/js/editor.js`: Gutenberg editor integration.
- `src/js/front.js`: Frontend slider initialization.
- `src/scss/editor.scss`: Editor-specific styles.
- `src/scss/front.scss`: Frontend styles.
- `slider-responsive-ui.js`: Responsive settings UI component.

## Customization

The slider can be extensively customized through the Gutenberg sidebar. Options include:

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