import { createElement } from "react";
import { renderToString } from "react-dom/server";
import App from "./App.jsx";

export { PAGES, NOT_FOUND, pageHead, sitemap } from "./seo.js";
export const render = (path) => renderToString(createElement(App, { path }));
