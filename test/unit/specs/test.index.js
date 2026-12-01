'use strict';

const { x } = require('./../../../src/index');

describe('General', () => {
    it('happy path', () => {

        const css = x`//div[@id="foo"]`;
        expect(css)
            .toEqual('div#foo');

    });

    it('keeps the result for templates without interpolation', () => {
        expect(x`//div[@class="foo"]`).toEqual('div[class="foo"]');
        expect(x`//ul/li[2]`).toEqual('ul > li:nth-of-type(2)');
        expect(x`//*[@id="x"]//li[3]`).toEqual('#x li:nth-of-type(3)');
        expect(x`//div | //span`).toEqual('div, span');
        expect(x`//a[contains(@href, "docs")]`).toEqual('a[href*="docs"]');
        expect(x`//input[@name="q"]`).toEqual('input[name="q"]');
        expect(x`//ul/li[last()]`).toEqual('ul > li:last-of-type');
    });
});

describe('Interpolation', () => {
    it('inserts a value into an attribute', () => {
        const id = 'foo';
        expect(x`//div[@id="${id}"]`).toEqual('div#foo');
    });

    it('inserts a value as a tag name', () => {
        const tag = 'span';
        expect(x`//${tag}[@class="a"]`).toEqual('span[class="a"]');
    });

    it('inserts several values', () => {
        const tag = 'section';
        const name = 'data-role';
        const value = 'main';
        expect(x`//${tag}[@${name}="${value}"]/p`)
            .toEqual('section[data-role="main"] > p');
    });

    it('inserts a number', () => {
        const index = 3;
        expect(x`//ul/li[${index}]`).toEqual('ul > li:nth-of-type(3)');
    });

    it('inserts values at the start and the end', () => {
        const root = '//main';
        const leaf = 'a';
        expect(x`${root}//${leaf}`).toEqual('main a');
    });
});

describe('Sibling axis', () => {
    it('matches every following sibling with ~', () => {
        expect(x`//h1/following-sibling::p`).toEqual('h1 ~ p');
        expect(x`//h1/following-sibling::*`).toEqual('h1 ~ *');
        expect(x`//h1/following-sibling::p[last()]`)
            .toEqual('h1 ~ p:last-of-type');
    });

    it('matches only the next sibling with + for *[1]', () => {
        expect(x`//h1/following-sibling::*[1]`).toEqual('h1 + *');
    });
});

describe('Exact attribute values', () => {
    it('compares the whole class attribute', () => {
        expect(x`//div[@class="a b"]`).toEqual('div[class="a b"]');
    });

    it('uses .class for the class token idiom with normalize-space', () => {
        expect(x`//div[contains(concat(" ", normalize-space(@class), " "), " a ")]`)
            .toEqual('div.a');
        expect(x`//*[contains(concat(' ', normalize-space(@class), ' '), ' a-1 ')]`)
            .toEqual('.a-1');
        expect(x`//div[contains(concat(" ", normalize-space(@class), " "), " 1a ")]`)
            .toEqual('div[class~="1a"]');
    });

    it('splits classes only on spaces for the idiom without normalize-space', () => {
        expect(x`//div[contains(concat(" ", @class, " "), " a ")]`)
            .toEqual('div:is([class="a"], [class^="a "], [class$=" a"], [class*=" a "])');
        expect(x`//*[contains(concat(" ", @class, " "), " a ")]`)
            .toEqual(':is([class="a"], [class^="a "], [class$=" a"], [class*=" a "])');
    });

    it('uses an attribute selector for ids that are not identifiers', () => {
        expect(x`//div[@id="a.b"]`).toEqual('div[id="a.b"]');
        expect(x`//div[@id="1a"]`).toEqual('div[id="1a"]');
        expect(x`//div[@id="a b"]`).toEqual('div[id="a b"]');
    });

    it('quotes values with spaces once', () => {
        expect(x`//a[@title="a b"]`).toEqual('a[title="a b"]');
    });
});

describe('Case-insensitive attributes', () => {
    // https://html.spec.whatwg.org/multipage/semantics-other.html#case-sensitivity-of-selectors
    const caseInsensitive = [
        '//input[@type="text"]',
        '//input[@TYPE="text"]',
        '//section[@lang="en"]',
        '//div[@dir="rtl"]',
        '//form[@method="post"]',
        '//a[@target="_blank"]',
        '//a[@rel="noopener"]',
        '//meta[@http-equiv="refresh"]',
        '//input[contains(@type, "text")]'
    ];

    caseInsensitive.forEach((xPath) => {
        it(`throws for ${xPath}`, () => {
            expect(() => x([xPath])).toThrowError(/compares the value .* case-insensitively/);
        });
    });

    it('names the attribute and a workaround in the error message', () => {
        expect(() => x`//input[@type="text"]`).toThrowError(
            'Unsupported XPath: //input[@type="text"] '
            + '(no CSS equivalent for "[@type="text"]": '
            + 'in HTML documents CSS compares the value of "type" case-insensitively '
            + 'and Chrome does not support the case-sensitive "s" flag; '
            + 'if the case does not matter, use the CSS selector [type="text"] directly)'
        );
    });

    it('suggests the substring selector for contains()', () => {
        expect(() => x`//input[contains(@type, "text")]`)
            .toThrowError(/use the CSS selector \[type\*="text"\] directly/);
    });

    it('does not call valid XPath invalid', () => {
        expect(() => x`//input[@type="text"]`).not.toThrowError(/Invalid/);
    });

    it('converts values without letters', () => {
        expect(x`//input[@type="1"]`).toEqual('input[type="1"]');
        expect(x`//td[@align="1-2"]`).toEqual('td[align="1-2"]');
    });

    it('converts other attributes as before', () => {
        expect(x`//input[@name="Text"]`).toEqual('input[name="Text"]');
        expect(x`//a[@data-type="text"]`).toEqual('a[data-type="text"]');
    });
});

describe('Positions and wildcards', () => {
    it('counts all children for *', () => {
        expect(x`//ul/*[2]`).toEqual('ul > :nth-child(2)');
        expect(x`//ul/*[last()]`).toEqual('ul > :last-child');
    });

    it('supports * after the first step', () => {
        expect(x`//div//*`).toEqual('div *');
        expect(x`//div/*`).toEqual('div > *');
    });

    it('anchors an absolute path at the root element', () => {
        expect(x`/html/body`).toEqual('html > body');
        expect(x`/*`).toEqual(':root');
    });
});

describe('SVG and MathML elements', () => {
    // In an HTML document an unprefixed name in XPath matches only elements
    // in the HTML namespace, while a CSS type selector also matches SVG
    // and MathML elements: //svg finds nothing, svg finds the <svg>.
    const foreign = [
        '//svg',
        '//svg/rect',
        '//div//path',
        '//g[@id="a"]',
        '//textPath',
        '//clippath',
        '//linearGradient',
        '//feGaussianBlur',
        '//math',
        '//math/mi',
        '//mfrac',
        '//annotation-xml',
        '//div/following-sibling::svg',
        'id("main")/svg'
    ];

    foreign.forEach((xPath) => {
        it(`throws for ${xPath}`, () => {
            expect(() => x([xPath])).toThrowError(/Unsupported XPath: .*SVG or MathML element/);
        });
    });

    it('names the element in the error message', () => {
        expect(() => x`//div/svg`).toThrowError(
            'Unsupported XPath: //div/svg '
            + '(no CSS equivalent for "/svg": "svg" is an SVG or MathML element; '
            + 'in an HTML document XPath matches only HTML elements by name, '
            + 'while CSS also matches SVG and MathML elements, so use the CSS selector directly)'
        );
    });

    it('converts names shared with HTML', () => {
        expect(x`//a`).toEqual('a');
        expect(x`//title`).toEqual('title');
        expect(x`//div[@class="svg"]`).toEqual('div[class="svg"]');
        expect(x`//svg-icon`).toEqual('svg-icon');
    });
});

describe('Plain string', () => {
    it('accepts a regular string argument', () => {
        expect(x('//div[@id="foo"]')).toEqual('div#foo');
    });
});

describe('Unsupported XPath', () => {
    const unsupported = [
        '//div/text()',
        '//div[position()=2]',
        '//div/..',
        '//div/@href',
        '//div[@id="a"]/@href',
        '//div/ancestor::section',
        '//div/preceding-sibling::p',
        '//div[@data-x>3]',
        '//div[ @id = "a" ]',
        '//div[@id="foo"]junk',
        '//h1/following-sibling::p[1]',
        '//h1/following-sibling::p[2]',
        '//h1/following-sibling::*[2]',
        '//h1//following-sibling::p',
        '//following-sibling::p',
        '//li[@class="a"][2]',
        '//li[@class="a"][last()]',
        '//svg:rect',
        '//div[@xml:lang="en"]',
        'div/span',
        'id("a b")',
        'id(main)',
        '//div[contains(concat("  ", @class, "  "), "  a  ")]',
        '//div[contains(concat(" ", @class, " "), "a")]'
    ];

    unsupported.forEach((xPath) => {
        it(`throws a readable error for ${xPath}`, () => {
            expect(() => x([xPath]))
                .toThrowError(/^(Invalid or u|U)nsupported XPath: /);
        });
    });

    it('names the expression in the error message', () => {
        expect(() => x`//div/..`)
            .toThrowError('Invalid or unsupported XPath: //div/.. (no CSS equivalent for "/..")');
    });

    it('does not call recognized but unsupported XPath invalid', () => {
        expect(() => x`//h1/following-sibling::p[1]`).toThrowError(
            'Unsupported XPath: //h1/following-sibling::p[1] '
            + '(no CSS equivalent for "/following-sibling::p[1]")'
        );
        expect(() => x`//li[@class="a"][2]`).toThrowError(/^Unsupported XPath: /);
        expect(() => x`id("a b")`).toThrowError(/^Unsupported XPath: /);
    });

    it('throws for an interpolated value that breaks the expression', () => {
        const id = 'a"b';
        expect(() => x`//div[@id="${id}"]`)
            .toThrowError(/Invalid or unsupported XPath/);
    });

    it('throws for a missing expression', () => {
        expect(() => x``).toThrowError(/Missing XPath expression/);
        expect(() => x()).toThrowError(TypeError);
    });
});
