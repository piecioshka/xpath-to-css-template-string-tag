'use strict';

// The conversion is done here, step by step, instead of by `xpath-to-css`.
// That library maps `following-sibling::` to `+` (only the next sibling),
// `[@class="a b"]` to `.a.b`, `*[2]` to `:nth-of-type(2)` and emits invalid
// selectors for ids like `a.b` or `1a`. Each step below is either converted
// to a CSS selector that matches exactly the same elements or rejected.

const NAME = '[a-zA-Z_][-\\w]*';
const VALUE = '\\s*[\\w/:][-/\\w\\s,:;.]*';
const CLASS_TOKEN = '[a-zA-Z0-9_-]+';
const IDENTIFIER = /^-?[a-zA-Z_][-\w]*$/;

function quoted(group) {
    return `(?:"(?<${group}D>${VALUE})"|'(?<${group}S>${VALUE})')`;
}

const CLASS_IDIOM = 'contains\\s*\\(\\s*concat\\(["\']\\s+["\']\\s*,\\s*@class\\s*,\\s*["\']\\s+["\']\\)'
    + `\\s*,\\s*["']\\s+(?<token>${CLASS_TOKEN})\\s+["']\\)`;
const EQUALS = `@(?<eqName>${NAME})=${quoted('eq')}`;
const CONTAINS = `contains\\(@(?<inName>${NAME}),\\s*${quoted('in')}\\)`;
const PREDICATE = `\\[(?:${CLASS_IDIOM}|${EQUALS}|${CONTAINS})\\]`;
const NTH = '\\[\\s*(?<nth>\\d+|last\\(\\s*\\))\\s*\\]';
const STEP = `(?<axis>//|/(?:following-sibling::)?)(?<tag>${NAME}|\\*)(?:${PREDICATE})?(?:${NTH})?`;
const ID_STEP = `id\\(${quoted('id')}\\)`;

function reject(xPath, fragment) {
    throw new Error(`Invalid or unsupported XPath: ${xPath} (no CSS equivalent for "${fragment}")`);
}

function cssString(value) {
    return `"${value}"`;
}

function idSelector(value) {
    return IDENTIFIER.test(value) ? `#${value}` : `[id=${cssString(value)}]`;
}

function predicateToCss(groups) {
    if (groups.token) {
        const token = groups.token;
        return IDENTIFIER.test(token) ? `.${token}` : `[class~=${cssString(token)}]`;
    }

    if (groups.eqName) {
        const value = groups.eqD || groups.eqS;
        return groups.eqName === 'id'
            ? idSelector(value)
            : `[${groups.eqName}=${cssString(value)}]`;
    }

    if (groups.inName) {
        return `[${groups.inName}*=${cssString(groups.inD || groups.inS)}]`;
    }

    return '';
}

const FIRST = 1;

function nthToCss(nth, isAnyElement) {
    if (!nth) {
        return '';
    }

    if (nth.startsWith('last')) {
        return isAnyElement ? ':last-child' : ':last-of-type';
    }

    const position = parseInt(nth, 10);

    if (position === FIRST) {
        return isAnyElement ? ':first-child' : ':first-of-type';
    }

    return isAnyElement ? `:nth-child(${position})` : `:nth-of-type(${position})`;
}

function isSiblingAxis(axis) {
    return axis.endsWith('::');
}

function hasPredicate(groups) {
    return Boolean(groups.token || groups.eqName || groups.inName);
}

// `following-sibling::*[1]` is the next sibling (`+ *`); every other
// position on this axis counts only the following siblings, which CSS
// cannot express (`following-sibling::p[1]` is the first `p` after,
// not the adjacent element). `[last()]` is fine: the last `p` of the
// parent follows the context element whenever any `p` does.
function siblingStepToCss(xPath, match, simple) {
    const { tag, nth } = match.groups;

    if (!nth || nth.startsWith('last')) {
        return ` ~ ${simple}`;
    }

    if (tag === '*' && parseInt(nth, 10) === FIRST && !hasPredicate(match.groups)) {
        return ' + *';
    }

    const [text] = match;
    return reject(xPath, text);
}

function firstStepToCss(xPath, match, simple) {
    const { axis, tag } = match.groups;

    if (isSiblingAxis(axis)) {
        const [text] = match;
        reject(xPath, text);
    }

    // `/div` is the root element only, `//div` any `div`.
    if (axis === '/' && tag !== 'html') {
        return simple === '*' ? ':root' : `${simple}:root`;
    }

    return simple;
}

function simpleSelector(xPath, match) {
    const groups = match.groups;
    const isAnyElement = groups.tag === '*';

    // In XPath the position is counted after the predicate filters the
    // nodes, in CSS before it (`li.a:nth-of-type(2)` is not the second
    // `li.a`).
    if (groups.nth && hasPredicate(groups)) {
        const [text] = match;
        reject(xPath, text);
    }

    const tag = isAnyElement ? '' : groups.tag;
    return (tag + predicateToCss(groups) + nthToCss(groups.nth, isAnyElement)) || '*';
}

function stepToCss(xPath, match, isFirst) {
    const { axis } = match.groups;
    const simple = simpleSelector(xPath, match);

    if (isFirst) {
        return firstStepToCss(xPath, match, simple);
    }

    if (isSiblingAxis(axis)) {
        return siblingStepToCss(xPath, match, simple);
    }

    return (axis === '//' ? ' ' : ' > ') + simple;
}

function idStepToCss(xPath, match) {
    const [text] = match;
    const value = (match.groups.idD || match.groups.idS).trim();

    // `id("a b")` selects both ids.
    if ((/\s/).test(value)) {
        reject(xPath, text);
    }

    return idSelector(value);
}

function branchToCss(xPath, branch) {
    if (!branch) {
        reject(xPath, '|');
    }

    const step = new RegExp(STEP, 'y');
    const idStep = new RegExp(ID_STEP, 'y');
    const idMatch = idStep.exec(branch);
    let css = idMatch ? idStepToCss(xPath, idMatch) : '';
    let position = idStep.lastIndex;

    while (position < branch.length) {
        step.lastIndex = position;
        const match = step.exec(branch);

        if (!match) {
            reject(xPath, branch.slice(position));
        }

        css += stepToCss(xPath, match, css === '');
        position = step.lastIndex;
    }

    return css;
}

function convert(xPath) {
    if (!xPath.trim()) {
        throw new Error('Missing XPath expression');
    }

    return xPath
        .split('|')
        .map((branch) => branchToCss(xPath, branch.trim()))
        .join(', ');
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
    return convert(assemble(strings, values));
}

module.exports = { x };
