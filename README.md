# xpath-to-css-template-string-tag

[![node version](https://img.shields.io/node/v/xpath-to-css-template-string-tag.svg)](https://www.npmjs.com/package/xpath-to-css-template-string-tag)
[![npm version](https://badge.fury.io/js/xpath-to-css-template-string-tag.svg)](https://badge.fury.io/js/xpath-to-css-template-string-tag)
[![downloads count](https://img.shields.io/npm/dt/xpath-to-css-template-string-tag.svg)](https://www.npmjs.com/package/xpath-to-css-template-string-tag)
[![size](https://packagephobia.com/badge?p=xpath-to-css-template-string-tag)](https://packagephobia.com/result?p=xpath-to-css-template-string-tag)
[![license](https://img.shields.io/npm/l/xpath-to-css-template-string-tag.svg)](https://piecioshka.mit-license.org)
[![github-ci](https://github.com/piecioshka/xpath-to-css-template-string-tag/actions/workflows/ci.yml/badge.svg)](https://github.com/piecioshka/xpath-to-css-template-string-tag/actions/workflows/ci.yml)

🔨 Convert XPath to Selector as [Tagged template literal](https://exploringjs.com/es6/ch_template-literals.html#_tagged-template-literals)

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

The selector matches exactly the same elements as the XPath, so a few results differ from a naive translation:

| XPath                                              | CSS                  | Why                                                    |
| -------------------------------------------------- | -------------------- | ------------------------------------------------------ |
| `//h1/following-sibling::p`                        | `h1 ~ p`             | every following sibling, not only the adjacent one     |
| `//h1/following-sibling::*[1]`                     | `h1 + *`             | the adjacent sibling                                   |
| `//div[@class="a b"]`                              | `div[class="a b"]`   | `@class="..."` compares the whole attribute value      |
| `//div[contains(concat(" ", @class, " "), " a ")]` | `div.a`              | the usual XPath idiom for a single class               |
| `//div[@id="a.b"]`                                 | `div[id="a.b"]`      | `#a.b` would mean id `a` and class `b`                 |
| `//ul/*[2]`                                        | `ul > :nth-child(2)` | `*[n]` counts all children, `li[n]` only `li` elements |
| `/div`                                             | `div:root`           | an absolute path starts at the root element            |

## Unsupported XPath

CSS cannot express everything XPath can. When the expression (after interpolation) contains a part without a CSS equivalent, `x` throws an `Error` starting with `Invalid or unsupported XPath` instead of returning a selector that matches different elements. Examples:

- `text()`, `position()`, `count()`, `not()`, `and`, `or`
- axes other than `following-sibling::` (e.g. `..`, `parent::`, `ancestor::`, `preceding-sibling::`)
- a position on `following-sibling::` other than `*[1]` and `[last()]` (`following-sibling::p[1]` is the first `p` after, not the adjacent element)
- a predicate followed by a position (`//li[@class="a"][2]`), because XPath counts after filtering and CSS before
- relative paths (`div/span`); start with `/`, `//` or `id("...")`
- namespaced names (`//svg:rect`, `[@xml:lang="en"]`)
- `id("a b")` with several ids
- selecting attributes (`//a/@href`)
- comparisons other than `=` (`[@data-x>3]`)
- attribute values with characters outside `[-/\w\s,:;.]` (e.g. quotes); interpolated values are inserted as text and are not escaped, so a value with a quote or an object (`[object Object]`) ends with this error

Supported: tag names and `*`, `/`, `//`, `following-sibling::`, `[@attr="value"]`, `[contains(@attr, "value")]`, `[contains(concat(" ", @class, " "), " value ")]`, `[n]`, `[last()]`, `id("value")` and `|`.

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2026
