'use strict';

const xPathToCss = require('xpath-to-css');

// Grammar of a single location step that `xpath-to-css` understands.
// The library scans the expression with a global regex and silently skips
// everything it does not recognize (e.g. `//div/..` becomes `div`), so we
// check that the supported steps cover the whole expression.
const VALUE = '\\s*[\\w/:][-/\\w\\s,:;.]*';
const ATTRIBUTE = '@?[.a-zA-Z_:][-\\w:.]*(?:\\(\\))?';
const QUOTED = `["']${VALUE}["']`;
const PREDICATE = `\\[(?:${ATTRIBUTE}=${QUOTED}|contains\\(${ATTRIBUTE},\\s*${QUOTED}\\))\\]`;
const NTH = '\\[\\s*(?:\\d+|last\\(\\s*\\))\\s*\\]';
const STEP = `//?(?:following-sibling::)?([a-zA-Z][a-zA-Z0-9:-]*|\\*)(${PREDICATE})?(${NTH})?`;
const ID_STEP = `id\\(["']?${VALUE}["']?\\)`;

// Same normalization the library applies before parsing.
const CLASS_CONTAINS = /contains\s*\(\s*concat\(["']\s+["']\s*,\s*@class\s*,\s*["']\s+["']\)\s*,\s*["']\s+([a-zA-Z0-9-_]+)\s+["']\)/gi;

function reject(xPath, fragment) {
    throw new Error(`Invalid or unsupported XPath: ${xPath} (no CSS equivalent for "${fragment}")`);
}

function checkStep(xPath, match, isFirst) {
    const [text, tag, predicate, nth] = match;

    // Axes other than `following-sibling::` (e.g. `ancestor::`) look
    // like a namespaced tag name to the library.
    if (tag.includes('::')) {
        reject(xPath, text);
    }

    // A bare `*` after the first step turns into an empty string,
    // e.g. `//div//*` would become `div ` (matches the div itself).
    if (tag === '*' && !predicate && !nth && !isFirst) {
        reject(xPath, text);
    }
}

function checkBranch(xPath, branch) {
    const step = new RegExp(STEP, 'y');
    const idStep = new RegExp(ID_STEP, 'y');
    const hasIdStep = Boolean(idStep.exec(branch));
    let position = idStep.lastIndex;
    let isFirst = !hasIdStep;

    while (position < branch.length) {
        step.lastIndex = position;
        const match = step.exec(branch);

        if (!match) {
            reject(xPath, branch.slice(position));
        }

        checkStep(xPath, match, isFirst);
        isFirst = false;
        position = step.lastIndex;
    }
}

function assertFullyConverted(xPath) {
    xPath.replace(CLASS_CONTAINS, '@class="$1"')
        .split('|')
        .forEach((branch) => checkBranch(xPath, branch.trim()));
}

function assemble(strings, values) {
    if (typeof strings === 'string') {
        return strings;
    }

    if (!Array.isArray(strings)) {
        throw new TypeError('Expected a tagged template or an XPath string');
    }

    const raw = Array.isArray(strings.raw) ? strings.raw : strings;

    return strings.reduce((result, cooked, index) => {
        const chunk = typeof cooked === 'string' ? cooked : raw[index];
        const value = index < values.length ? String(values[index]) : '';
        return result + chunk + value;
    }, '');
}

/**
 * Convert XPath to a CSS selector. Works as a tag for template literals
 * (interpolated values are inserted into the expression before the
 * conversion) and as a regular function taking a string.
 *
 * @param {TemplateStringsArray|Array<string>|string} strings
 * @param {...*} values
 * @return {string} - String which is a Selector (ex. in CSS, or jQuery)
 * @throws {Error} When the XPath has no CSS equivalent
 */
function x(strings, ...values) {
    const xPath = assemble(strings, values);
    const css = xPathToCss(xPath);
    assertFullyConverted(xPath);
    return css;
}

module.exports = { x };
