// The playground embeds the web export from a subfolder, so its links have to be relative.
// In release builds of the Android app, the same setting makes every image disappear.
const isWebExport = process.argv.includes('web');

module.exports = ({ config }) => ({
  ...config,
  ...(isWebExport && { experiments: { baseUrl: '.' } }),
});
