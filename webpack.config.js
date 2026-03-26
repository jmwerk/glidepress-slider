const path = require('path');
const { CleanWebpackPlugin } = require('clean-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const RemoveEmptyScriptsPlugin = require('webpack-remove-empty-scripts');
const DependencyExtractionWebpackPlugin = require('@wordpress/dependency-extraction-webpack-plugin');

module.exports = (env, argv) => {
    const isProduction = argv.mode === 'production';

    return {
        mode: isProduction ? 'production' : 'development',
        devtool: isProduction ? 'source-map' : 'eval-source-map',
        entry: {
            'editor-style': './src/scss/editor.scss',
            'front-style': './src/scss/front.scss',
            'editor-script': './src/editor.js',
            'front-script': './src/js/front.js',
        },
        output: {
            path: path.resolve(__dirname, 'dist'),
            filename: '[name].min.js',
        },
        module: {
            rules: [
                {
                    test: /\.(css|scss)/i,
                    use: [
                        MiniCssExtractPlugin.loader,
                        {
                            loader: 'css-loader',
                            options: {
                                sourceMap: !isProduction,
                            },
                        },
                        {
                            loader: 'postcss-loader',
                            options: {
                                postcssOptions: {
                                    plugins: [
                                        ['postcss-preset-env'],
                                    ],
                                },
                            },
                        },
                        {
                            loader: 'sass-loader',
                            options: {
                                implementation: require('sass'),
                                api: 'modern',
                                sassOptions: {
                                    loadPaths: [path.resolve(__dirname, 'node_modules')],
                                },
                                sourceMap: !isProduction,
                            },
                        },
                    ],
                },
                {
                    test: /\.js$/i,
                    exclude: /node_modules/,
                    use: {
                        loader: 'babel-loader',
                    },
                },
            ],
        },
        plugins: [
            new RemoveEmptyScriptsPlugin(),
            new CleanWebpackPlugin(),
            new MiniCssExtractPlugin({
                filename: '[name].min.css',
                chunkFilename: '[id].min.css',
            }),
            new DependencyExtractionWebpackPlugin(),
        ],
        optimization: {
            minimize: isProduction,
        },
    };
};