'use strict';

const { x } = require('./../../../src/index');

describe('General', () => {
    it('happy path', () => {

        const css = x`//div[@id="foo"]`;
        expect(css)
            .toEqual('div#foo');

    });

    it('keeps the result for templates without interpolation', () => {
        expect(x`//div[@class="foo"]`).toEqual('div.foo');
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
        expect(x`//${tag}[@class="a"]`).toEqual('span.a');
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
        '//div[@id="a"]//*'
    ];

    unsupported.forEach((xPath) => {
        it(`throws a readable error for ${xPath}`, () => {
            expect(() => x([xPath]))
                .toThrowError(/Invalid or unsupported XPath/);
        });
    });

    it('names the expression in the error message', () => {
        expect(() => x`//div/..`)
            .toThrowError('Invalid or unsupported XPath: //div/.. (no CSS equivalent for "/..")');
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
