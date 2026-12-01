'use strict';

// The conversion is done here, step by step, instead of by `xpath-to-css`.
// That library maps `following-sibling::` to `+` (only the next sibling),
// `[@class="a b"]` to `.a.b`, `*[2]` to `:nth-of-type(2)` and emits invalid
// selectors for ids like `a.b` or `1a`. Each step below is either converted
// to a CSS selector that matches exactly the same elements or rejected.

// In HTML documents CSS compares the values of these attributes ASCII
// case-insensitively, XPath always exactly. The `s` flag
// (`[type="text" s]`) would fix it and works in Firefox and Safari, but
// Chrome rejects it as an invalid selector (checked in test/browser).
// https://html.spec.whatwg.org/multipage/semantics-other.html#case-sensitivity-of-selectors
const CASE_INSENSITIVE_ATTRIBUTES = new Set([
    'accept', 'accept-charset', 'align', 'alink', 'axis', 'bgcolor', 'charset',
    'checked', 'clear', 'codetype', 'color', 'compact', 'declare', 'defer',
    'dir', 'direction', 'disabled', 'enctype', 'face', 'frame', 'hreflang',
    'http-equiv', 'lang', 'language', 'link', 'media', 'method', 'multiple',
    'nohref', 'noresize', 'noshade', 'nowrap', 'readonly', 'rel', 'rev',
    'rules', 'scope', 'scrolling', 'selected', 'shape', 'target', 'text',
    'type', 'valign', 'valuetype', 'vlink'
]);
const LETTER = /[a-z]/i;

// In an HTML document an unprefixed name test in XPath matches only
// elements in the HTML namespace, so //svg and //rect find nothing, while
// the CSS type selectors find them. Names shared with HTML (`a`, `script`,
// `style`, `title`) are converted and documented as a difference.
// Compared in lower case: `//clippath` finds nothing in XPath either.
const FOREIGN_ELEMENTS = new Set([
    // SVG 2, filter effects and animations
    'svg', 'g', 'defs', 'desc', 'metadata', 'symbol', 'use', 'switch',
    'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
    'text', 'tspan', 'textpath', 'image', 'foreignobject', 'marker',
    'pattern', 'clippath', 'mask', 'lineargradient', 'radialgradient',
    'stop', 'filter', 'view', 'animate', 'animatemotion',
    'animatetransform', 'set', 'mpath', 'feblend', 'fecolormatrix',
    'fecomponenttransfer', 'fecomposite', 'feconvolvematrix',
    'fediffuselighting', 'fedisplacementmap', 'fedistantlight',
    'fedropshadow', 'feflood', 'fefunca', 'fefuncb', 'fefuncg', 'fefuncr',
    'fegaussianblur', 'feimage', 'femerge', 'femergenode', 'femorphology',
    'feoffset', 'fepointlight', 'fespecularlighting', 'fespotlight',
    'fetile', 'feturbulence',
    // MathML Core
    'math', 'maction', 'annotation', 'annotation-xml', 'menclose',
    'merror', 'mfrac', 'mi', 'mmultiscripts', 'mn', 'mo', 'mover',
    'mpadded', 'mphantom', 'mprescripts', 'mroot', 'mrow', 'ms', 'mspace',
    'msqrt', 'mstyle', 'msub', 'msubsup', 'msup', 'mtable', 'mtd', 'mtext',
    'mtr', 'munder', 'munderover', 'none', 'semantics'
]);

const NAME = '[a-zA-Z_][-\\w]*';
const VALUE = '\\s*[\\w/:][-/\\w\\s,:;.]*';
const CLASS_TOKEN = '[a-zA-Z0-9_-]+';
const IDENTIFIER = /^-?[a-zA-Z_][-\w]*$/;

function quoted(group) {
    return `(?:"(?<${group}D>${VALUE})"|'(?<${group}S>${VALUE})')`;
}

// `contains(concat(" ", @class, " "), " c ")`, optionally with
// `normalize-space(@class)`. The padding has to be exactly one space.
const SPACE = '(?:" "|\' \')';
const CLASS_IDIOM = `contains\\s*\\(\\s*concat\\(\\s*${SPACE}\\s*,\\s*`
    + '(?:(?<normalized>normalize-space\\(\\s*@class\\s*\\))|@class)'
    + `\\s*,\\s*${SPACE}\\s*\\)\\s*,\\s*(?:" (?<tokenD>${CLASS_TOKEN}) "|' (?<tokenS>${CLASS_TOKEN}) ')\\s*\\)`;
const EQUALS = `@(?<eqName>${NAME})=${quoted('eq')}`;
const CONTAINS = `contains\\(@(?<inName>${NAME}),\\s*${quoted('in')}\\)`;
const PREDICATE = `\\[(?:${CLASS_IDIOM}|${EQUALS}|${CONTAINS})\\]`;
const NTH = '\\[\\s*(?<nth>\\d+|last\\(\\s*\\))\\s*\\]';
const STEP = `(?<axis>//|/(?:following-sibling::)?)(?<tag>${NAME}|\\*)(?<predicate>${PREDICATE})?(?:${NTH})?`;
const ID_STEP = `id\\(${quoted('id')}\\)`;

// A part the grammar below does not recognize may be a syntax error or a
// valid XPath construct, hence "Invalid or unsupported".
function reject(xPath, fragment) {
    throw new Error(`Invalid or unsupported XPath: ${xPath} (no CSS equivalent for "${fragment}")`);
}

// A recognized, valid XPath step that has no exact CSS equivalent.
function rejectValid(xPath, fragment, reason) {
    const details = reason ? `: ${reason}` : '';
    throw new Error(`Unsupported XPath: ${xPath} (no CSS equivalent for "${fragment}"${details})`);
}

function cssString(value) {
    return `"${value}"`;
}

function idSelector(value) {
    return IDENTIFIER.test(value) ? `#${value}` : `[id=${cssString(value)}]`;
}

// `.c` splits the class attribute on any ASCII whitespace, like
// `normalize-space()`. Without it XPath splits only on spaces, so the
// token has to be the whole value, or be followed or preceded by a space.
function classToCss(groups) {
    const token = groups.tokenD || groups.tokenS;

    if (!groups.normalized) {
        const variants = [
            `[class=${cssString(token)}]`,
            `[class^=${cssString(`${token} `)}]`,
            `[class$=${cssString(` ${token}`)}]`,
            `[class*=${cssString(` ${token} `)}]`
        ];
        return `:is(${variants.join(', ')})`;
    }

    return IDENTIFIER.test(token) ? `.${token}` : `[class~=${cssString(token)}]`;
}

function checkCaseSensitivity(xPath, groups, name, naive) {
    const value = groups.eqD || groups.eqS || groups.inD || groups.inS;
    const isCaseInsensitive = CASE_INSENSITIVE_ATTRIBUTES
        .has(name.toLowerCase());

    if (isCaseInsensitive && LETTER.test(value)) {
        rejectValid(
            xPath,
            groups.predicate,
            `in HTML documents CSS compares the value of "${name}" case-insensitively`
            + ' and Chrome does not support the case-sensitive "s" flag;'
            + ` if the case does not matter, use the CSS selector ${naive} directly`
        );
    }
}

function predicateToCss(xPath, groups) {
    if (groups.tokenD || groups.tokenS) {
        return classToCss(groups);
    }

    if (groups.eqName) {
        const value = groups.eqD || groups.eqS;
        const css = `[${groups.eqName}=${cssString(value)}]`;
        checkCaseSensitivity(xPath, groups, groups.eqName, css);
        return groups.eqName === 'id' ? idSelector(value) : css;
    }

    if (groups.inName) {
        const value = groups.inD || groups.inS;
        const css = `[${groups.inName}*=${cssString(value)}]`;
        checkCaseSensitivity(xPath, groups, groups.inName, css);
        return css;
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
    return Boolean(groups.predicate);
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
    return rejectValid(xPath, text);
}

function firstStepToCss(xPath, match, simple) {
    const { axis, tag } = match.groups;

    if (isSiblingAxis(axis)) {
        const [text] = match;
        rejectValid(xPath, text);
    }

    // `/div` is the root element only, `//div` any `div`.
    if (axis === '/' && tag !== 'html') {
        return simple === '*' ? ':root' : `${simple}:root`;
    }

    return simple;
}

function checkForeignElement(xPath, match) {
    const { axis, tag } = match.groups;

    if (FOREIGN_ELEMENTS.has(tag.toLowerCase())) {
        rejectValid(
            xPath,
            axis + tag,
            `"${tag}" is an SVG or MathML element;`
            + ' in an HTML document XPath matches only HTML elements by name,'
            + ' while CSS also matches SVG and MathML elements, so use the CSS selector directly'
        );
    }
}

function simpleSelector(xPath, match) {
    const groups = match.groups;
    const isAnyElement = groups.tag === '*';

    checkForeignElement(xPath, match);

    // In XPath the position is counted after the predicate filters the
    // nodes, in CSS before it (`li.a:nth-of-type(2)` is not the second
    // `li.a`).
    if (groups.nth && hasPredicate(groups)) {
        const [text] = match;
        rejectValid(xPath, text);
    }

    const tag = isAnyElement ? '' : groups.tag;
    return (tag + predicateToCss(xPath, groups) + nthToCss(groups.nth, isAnyElement)) || '*';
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
        rejectValid(xPath, text);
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
 * @throws {Error} When the XPath has no CSS equivalent ("Unsupported XPath")
 *     or a part of it is not recognized ("Invalid or unsupported XPath")
 */
function x(strings, ...values) {
    return convert(assemble(strings, values));
}

module.exports = { x };
