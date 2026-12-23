/**
 * One of the app's own files, on its way into the end-to-end tests' build (next.config.ts): `process.env.NODE_ENV` reads "test"
 * there, where `next build` would write "production". Packages keep "production", so React and Next run as they do on the live site.
 */
module.exports = (source) => source.replace(/process\.env\.NODE_ENV/g, '"test"');
