const { DateTime } = require("luxon");
const CleanCSS = require("clean-css");
const UglifyJS = require("uglify-js");
const htmlmin = require("html-minifier");
const yaml = require("js-yaml");
const eleventyNavigationPlugin = require("@11ty/eleventy-navigation");
const Image = require("@11ty/eleventy-img");

module.exports = function(eleventyConfig) {

  // https://www.11ty.dev/docs/plugins/image/
  eleventyConfig.addShortcode("generateImage", async function(src, alt, sizes) {
    const safeAlt = (alt != null && alt !== "") ? String(alt) : "Image";
    if (!src || typeof src !== "string") {
      return "";
    }
    // Data URLs can't be processed by eleventy-img; output a simple img tag
    if (src.startsWith("data:")) {
      return `<img src="${src}" alt="${safeAlt.replace(/"/g, "&quot;")}" loading="lazy" decoding="async"${sizes ? ` sizes="${sizes}"` : ""}>`;
    }
    // Leading slash means URL path; use project-relative path for the filesystem
    const filePath = src.startsWith("/") && !src.startsWith("//") ? "." + src : src;
    let metadata = await Image(filePath, {
      widths: [500, 1000, "auto"],
      formats: ["avif", "jpeg"],
      urlPath: "/assets/img/",
      outputDir: "./_site/assets/img/"
    });
    const imageAttributes = {
      alt: safeAlt,
      sizes: sizes || undefined,
      loading: "lazy",
      decoding: "async",
    };
    return Image.generateHTML(metadata, imageAttributes);
  });

  // Eleventy Navigation https://www.11ty.dev/docs/plugins/navigation/
  eleventyConfig.addPlugin(eleventyNavigationPlugin);

  // Add support for YAML data files with .yml extension
  eleventyConfig.addDataExtension("yml", contents => yaml.load(contents));

  // Merge data instead of overriding
  // https://www.11ty.dev/docs/data-deep-merge/
  eleventyConfig.setDataDeepMerge(true);

  // Add support for post authors
  eleventyConfig.addCollection("myAuthors", collection => {
    const blogs = collection.getFilteredByGlob("posts/*.md");
    return blogs.reduce((coll, post) => {
      const author = post.data.author;
      if (!author) {
        return coll;
      }
      if (!coll.hasOwnProperty(author)) {
        coll[author] = [];
      }
      coll[author].push(post);
      return coll;
    }, {});
  });

  eleventyConfig.addCollection("coaches", (collectionApi) => {
		return collectionApi.getFilteredByTag("coaches");
	});

  // Date formatting (human readable)
  eleventyConfig.addFilter("readableDate", dateObj => {
    return DateTime.fromJSDate(dateObj).toFormat("LLL d yyyy");
  });

  // Date formatting (machine readable)
  eleventyConfig.addFilter("machineDate", dateObj => {
    return DateTime.fromJSDate(dateObj).toFormat("yyyy-MM-dd");
  });

  // Faux-pluralize an English string (used in components/postsList.njk)
  eleventyConfig.addFilter("pluralize", function (term, count = 1) {
    return count === 1 ? term : `${term}s`;
  });

  // Minify CSS
  eleventyConfig.addFilter("cssmin", function(code) {
    return new CleanCSS({}).minify(code).styles;
  });

  // Minify JS
  eleventyConfig.addFilter("jsmin", function(code) {
    let minified = UglifyJS.minify(code);
    if (minified.error) {
      console.log("UglifyJS error: ", minified.error);
      return code;
    }
    return minified.code;
  });

  // Minify HTML output
  eleventyConfig.addTransform("htmlmin", function(content, outputPath) {
    if (outputPath.indexOf(".html") > -1) {
      let minified = htmlmin.minify(content, {
        useShortDoctype: true,
        removeComments: true,
        collapseWhitespace: true
      });
      return minified;
    }
    return content;
  });

  // Don't process folders with static assets e.g. images
  eleventyConfig.addPassthroughCopy("assets/img"); // don't process the image folder
  eleventyConfig.addPassthroughCopy("admin/"); // don't process the CMS folder

  // Disable 11ty dev server live reload when using CMS locally
  eleventyConfig.setServerOptions({
    liveReload: false
  });

  return {
    templateFormats: ["md", "njk", "liquid"],

    // If your site lives in a different subdirectory, change this.
    // Leading or trailing slashes are all normalized away, so don’t worry about it.
    // If you don’t have a subdirectory, use "" or "/" (they do the same thing)
    // This is only used for URLs (it does not affect your file structure)
    pathPrefix: "/",

    markdownTemplateEngine: "liquid",
    htmlTemplateEngine: "njk",
    dataTemplateEngine: "njk",
    dir: {
      input: ".",
      includes: "_includes",
      data: "_data",
      output: "_site"
    }
  };
};
