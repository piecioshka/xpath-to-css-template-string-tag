# xpath-to-css-template-string-tag

[![node version](https://img.shields.io/node/v/xpath-to-css-template-string-tag.svg)](https://www.npmjs.com/package/xpath-to-css-template-string-tag)
[![npm version](https://badge.fury.io/js/xpath-to-css-template-string-tag.svg)](https://badge.fury.io/js/xpath-to-css-template-string-tag)
[![downloads count](https://img.shields.io/npm/dt/xpath-to-css-template-string-tag.svg)](https://www.npmjs.com/package/xpath-to-css-template-string-tag)
[![size](https://packagephobia.com/badge?p=xpath-to-css-template-string-tag)](https://packagephobia.com/result?p=xpath-to-css-template-string-tag)
[![license](https://img.shields.io/npm/l/xpath-to-css-template-string-tag.svg)](https://piecioshka.mit-license.org)
[![github-ci](https://github.com/piecioshka/xpath-to-css-template-string-tag/actions/workflows/ci.yml/badge.svg)](https://github.com/piecioshka/xpath-to-css-template-string-tag/actions/workflows/ci.yml)

🔨 Convert XPath to Selector as [Tagged template literal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals#tagged_templates)

## Usage

Installation:

```bash
npm install xpath-to-css-template-string-tag
```

```js
const { x } = require("xpath-to-css-template-string-tag");
x`//div[@id="foo"]`; // 'div#foo'
```

Interpolated values are inserted into the expression before the conversion:

```js
const id = "foo";
const tag = "span";
x`//div[@id="${id}"]`; // 'div#foo'
x`//${tag}[@class="a"]`; // 'span[class="a"]'
x`//ul/li[${3}]`; // 'ul > li:nth-of-type(3)'
```

It also works as a regular function: `x('//div[@id="foo"]')`.

## Exact equivalence

The selector matches exactly the same elements as the XPath (checked against `document.evaluate` in Chrome and jsdom), so a few results differ from a naive translation:

| XPath                                                               | CSS                                                                 | Why                                                                                                    |
| ------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `//h1/following-sibling::p`                                         | `h1 ~ p`                                                            | every following sibling, not only the adjacent one                                                     |
| `//h1/following-sibling::*[1]`                                      | `h1 + *`                                                            | the adjacent sibling                                                                                   |
| `//div[@class="a b"]`                                               | `div[class="a b"]`                                                  | `@class="..."` compares the whole attribute value                                                      |
| `//div[contains(concat(" ", normalize-space(@class), " "), " a ")]` | `div.a`                                                             | the usual XPath idiom for a single class                                                               |
| `//div[contains(concat(" ", @class, " "), " a ")]`                  | `div:is([class="a"], [class^="a "], [class$=" a"], [class*=" a "])` | without `normalize-space()` XPath splits classes only on spaces, `.a` on any whitespace (tab, newline) |
| `//div[@id="a.b"]`                                                  | `div[id="a.b"]`                                                     | `#a.b` would mean id `a` and class `b`                                                                 |
| `//ul/*[2]`                                                         | `ul > :nth-child(2)`                                                | `*[n]` counts all children, `li[n]` only `li` elements                                                 |
| `/div`                                                              | `div:root`                                                          | an absolute path starts at the root element                                                            |

Three known differences remain:

- documents in quirks mode (without `<!DOCTYPE html>`): browsers match `#id` and `.class` case-insensitively there, XPath does not;
- a form feed character inside `class`: `normalize-space()` does not treat it as whitespace, CSS does, so `.a` matches `class="a&#12;b"` and the `normalize-space()` idiom does not;
- element names shared by HTML and SVG (`a`, `script`, `style`, `title`): in an HTML document `//a` finds only HTML links, while `a` also finds `<a>` inside an `<svg>`. Other SVG and MathML names are rejected (see below). `*` is not affected: it matches elements in every namespace in XPath too.

Upgrading from 1.x? Results and errors changed in 1.1.0, 1.2.0, 1.3.0 and 2.0.0, see the [changelog](CHANGELOG.md).

## Unsupported XPath

CSS cannot express everything XPath can. When the expression (after interpolation) contains a part without a CSS equivalent, `x` throws an `Error` instead of returning a selector that matches different elements. The message starts with:

- `Unsupported XPath` when the XPath is valid and recognized, but has no exact CSS equivalent (e.g. `//input[@type="text"]`, `//svg`, `//h1/following-sibling::p[1]`);
- `Invalid or unsupported XPath` when a part of the expression is not recognized: a syntax error or a construct this package does not convert (e.g. `//div/..`, `text()`).

To catch both, match `/unsupported XPath/i`. Examples:

- `text()`, `position()`, `count()`, `not()`, `and`, `or`
- axes other than `following-sibling::` (e.g. `..`, `parent::`, `ancestor::`, `preceding-sibling::`)
- a position on `following-sibling::` other than `*[1]` and `[last()]` (`following-sibling::p[1]` is the first `p` after, not the adjacent element)
- a predicate followed by a position (`//li[@class="a"][2]`), because XPath counts after filtering and CSS before
- relative paths (`div/span`); start with `/`, `//` or `id("...")`
- namespaced names (`//svg:rect`, `[@xml:lang="en"]`)
- `id("a b")` with several ids
- `[@attr="value"]` and `[contains(@attr, "value")]` with a value containing letters for the attributes that HTML compares case-insensitively in CSS (see [below](#case-insensitive-attributes))
- SVG and MathML element names (`//svg`, `//rect`, `//path`, `//g`, `//math`, `//mi`, ...): in an HTML document an unprefixed name in XPath matches only HTML elements, so `//svg/rect` finds nothing, while `svg > rect` finds the rectangle. Write such selectors in CSS directly
- the class idiom with other padding than a single space (`concat("  ", @class, "  ")`)
- selecting attributes (`//a/@href`)
- comparisons other than `=` (`[@data-x>3]`)
- attribute values with characters outside `[-/\w\s,:;.]` (e.g. quotes); interpolated values are inserted as text and are not escaped, so a value with a quote or an object (`[object Object]`) ends with this error

Supported: tag names and `*`, `/`, `//`, `following-sibling::`, `[@attr="value"]`, `[contains(@attr, "value")]`, `[contains(concat(" ", @class, " "), " value ")]` (also with `normalize-space(@class)`), `[n]`, `[last()]`, `id("value")` and `|`.

## Case-insensitive attributes

In HTML documents CSS compares the values of these attributes case-insensitively, XPath exactly: `accept`, `accept-charset`, `align`, `alink`, `axis`, `bgcolor`, `charset`, `checked`, `clear`, `codetype`, `color`, `compact`, `declare`, `defer`, `dir`, `direction`, `disabled`, `enctype`, `face`, `frame`, `hreflang`, `http-equiv`, `lang`, `language`, `link`, `media`, `method`, `multiple`, `nohref`, `noresize`, `noshade`, `nowrap`, `readonly`, `rel`, `rev`, `rules`, `scope`, `scrolling`, `selected`, `shape`, `target`, `text`, `type`, `valign`, `valuetype`, `vlink` ([HTML spec](https://html.spec.whatwg.org/multipage/semantics-other.html#case-sensitivity-of-selectors)). `//input[@type="text"]` finds only `type="text"`, while `input[type="text"]` also finds `type="TEXT"`, so `x` throws for such a predicate when the value contains letters (`[@type="1"]` is converted).

Selectors Level 4 has a flag for an exact comparison, `[type="text" s]`, but browsers differ:

| Engine                  | `[type="text" s]`                 |
| ----------------------- | --------------------------------- |
| Chrome, Edge (Chromium) | invalid selector, `SyntaxError`   |
| Firefox                 | supported, same elements as XPath |
| Safari (WebKit)         | supported, same elements as XPath |
| jsdom                   | supported, same elements as XPath |

State as of December 2026 (Chrome, Firefox and WebKit run by Playwright, jsdom); `npm run e2e` has a test that fails once Chrome accepts the flag. Since a selector for tests and scrapers has to work in Chrome, `x` does not emit the flag. The error message suggests the plain selector: if the case does not matter to you, use `input[type="text"]` directly; if it does and you target only Firefox or Safari, write `input[type="text" s]` yourself.

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2026
