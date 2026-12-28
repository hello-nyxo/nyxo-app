module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      [
        'module-resolver',
        {
          extensions: [
            '.ios.ts',
            '.android.ts',
            '.ts',
            '.ios.tsx',
            '.android.tsx',
            '.tsx',
            '.jsx',
            '.js',
            '.json'
          ],
          alias: {
            '@assets': './assets',
            '@components': './src/components',
            '@config': './src/config',
            '@helpers': './src/helpers',
            '@hooks': './src/hooks',
            '@reducers': './src/store/reducers',
            '@selectors': './src/store/selectors',
            '@store': './src/store',
            '@styles': './src/styles',
            '@typings': './src/typings'
          }
        }
      ]
    ]
  };
};
