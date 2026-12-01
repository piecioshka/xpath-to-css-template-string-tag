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
const { x } = require('xpath-to-css-template-string-tag');
x`//div[@id="foo"]` // 'div#foo'
```

Interpolated values are inserted into the expression before the conversion:

```js
const id = 'foo';
const tag = 'span';
x`//div[@id="${id}"]` // 'div#foo'
x`//${tag}[@class="a"]` // 'span.a'
x`//ul/li[${3}]` // 'ul > li:nth-of-type(3)'
```

It also works as a regular function: `x('//div[@id="foo"]')`.

## Unsupported XPath

CSS cannot express everything XPath can. When the expression (after interpolation) contains a part without a CSS equivalent, `x` throws an `Error` starting with `Invalid or unsupported XPath` instead of returning a partial selector. Examples:

- `text()`, `position()`, `count()`, `not()`, `and`, `or`
- axes other than `following-sibling::` (e.g. `..`, `parent::`, `ancestor::`, `preceding-sibling::`)
- selecting attributes (`//a/@href`)
- comparisons other than `=` (`[@data-x>3]`)
- a bare `*` after the first step (`//div//*`)
- attribute values with characters outside `[-/\w\s,:;.]` (e.g. quotes)

Supported: tag names (also `*` and `ns:tag`), `/`, `//`, `following-sibling::`, `[@attr="value"]`, `[contains(@attr, "value")]`, `[n]`, `[last()]`, `id("value")` and `|`. The conversion itself is done by [xpath-to-css](https://www.npmjs.com/package/xpath-to-css).

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2026
