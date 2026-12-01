# Changelog

Versions 1.1.0, 1.2.0 and 1.3.0 changed results and started throwing for XPath that used to return a selector, although they were released as minor versions. 2.0.0 marks these changes as breaking. If you upgrade from 1.0.x, read every section below.

## 2.0.0 (2026-12-02)

### Breaking changes

- SVG and MathML element names (`//svg`, `//rect`, `//path`, `//g`, `//math`, `//mi`, ...) throw an `Unsupported XPath` error. In an HTML document an unprefixed name in XPath matches only HTML elements, so `//svg/rect` finds nothing, while `svg > rect` (returned by 1.x) finds the rectangle. Names shared with HTML (`a`, `script`, `style`, `title`) are still converted, the difference is documented in the README.
- Errors for valid XPath without an exact CSS equivalent start with `Unsupported XPath` instead of `Invalid or unsupported XPath`: case-insensitive attributes (`//input[@type="text"]`), positions on `following-sibling::` (`following-sibling::p[1]`), a predicate followed by a position (`//li[@class="a"][2]`), `id("a b")` and SVG/MathML names. Parts the converter does not recognize (`//div/..`, `text()`, syntax errors) keep `Invalid or unsupported XPath`.
- The error for case-insensitive attributes says that Chrome does not support the `s` flag and suggests the plain CSS selector, e.g. `use the CSS selector [type="text"] directly`.

### Migration

- If you match the error message, use `/unsupported XPath/i`, which covers both prefixes.
- Replace XPath with SVG or MathML names by CSS selectors written by hand (`svg > rect`).
- Replace `//input[@type="text"]` and similar (`lang`, `method`, `target`, `rel`, `dir`, ...) with `input[type="text"]` if the case of the value does not matter to you.
- To keep the 1.0.x behavior (approximate selectors, no errors), pin `xpath-to-css-template-string-tag@1.0.9`.

## 1.3.0 (2026-12-01)

- **Breaking:** `[@attr="value"]` and `[contains(@attr, "value")]` throw for the 46 attributes that HTML compares case-insensitively in CSS (`type`, `lang`, `dir`, `method`, `target`, `rel`, ...) when the value contains letters. In 1.2.0 `//input[@type="text"]` returned `input[type="text"]`, which also matches `type="TEXT"`. Values without letters (`[@type="1"]`) are converted.
- **Changed result:** `contains(concat(" ", @class, " "), " c ")` returns `:is([class="c"], [class^="c "], [class$=" c"], [class*=" c "])` instead of `.c`, because XPath splits classes only on spaces and `.c` also matches classes separated by a tab or a newline.
- **New:** the same idiom with `normalize-space(@class)` is converted to `.c` (1.2.0 threw).
- **Breaking:** the class idiom with padding other than a single space (`concat("  ", @class, "  ")`) throws.

## 1.2.0 (2026-12-01)

The conversion is done by this package; the `xpath-to-css` dependency is removed. Results changed for:

- `following-sibling::p`: `~ p` instead of `+ p` (every following sibling, not only the adjacent one); `following-sibling::*[1]` gives `+ *`, other positions on this axis throw.
- `[@class="a b"]`: `[class="a b"]` instead of `.a.b` (the whole attribute value).
- ids that are not CSS identifiers (`a.b`, `1a`, `a b`): `[id="a.b"]` instead of `#a.b`.
- `*[n]` and `*[last()]`: `:nth-child(n)` and `:last-child` instead of `:nth-of-type(n)` and `:last-of-type`.
- an absolute first step `/div`: `div:root` instead of `div`.
- attribute values with spaces: a valid selector instead of a double-quoted one.

**Breaking:** a predicate followed by a position (`//li[@class="a"][2]`), namespaced names (`//svg:rect`) and `id("a b")` throw. **New:** `*` after the first step (`//div//*`).

## 1.1.0 (2026-12-01)

- **Fixed:** interpolated values are inserted into the expression: `` x`//div[@id="${id}"]` `` returned `div` before. `x('...')` with a plain string works.
- **Breaking:** XPath with parts that have no CSS equivalent (`//div/..`, `//a/@href`, `[@data-x>3]`, `text()`) throws `Invalid or unsupported XPath: ...` instead of silently dropping those parts (`//div/..` returned `div`).
- **Changed:** `engines.node` is set to `>=20`.
- **New:** TypeScript types.

## 1.0.9 and earlier

A thin wrapper around `xpath-to-css`: only the first chunk of the template was converted and unsupported parts were silently dropped.
