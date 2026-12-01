'use strict';

// Compares `document.evaluate` with `querySelectorAll` in a real Chrome
// (headless), because jsdom does not implement every detail of selector
// matching in HTML documents (e.g. case-insensitive attribute values).

const http = require('node:http');
const { chromium } = require('playwright-core');
const { x } = require('./../../../src/index');
const { FIXTURE, EQUIVALENT, REJECTED } = require('./../../fixtures/dom');

const TIMEOUT = 60000;

function startServer(html) {
    const server = http.createServer((request, response) => {
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        response.end(html);
    });

    return new Promise((resolve) => {
        server.listen(0, '127.0.0.1', () => resolve(server));
    });
}

function compareInPage([xPath, selector]) {
    function describeNode(node) {
        return node.outerHTML.split('\n')[0];
    }

    const result = document.evaluate(
        xPath,
        document,
        null,
        XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
        null
    );
    const byXPath = [];

    for (let index = 0; index < result.snapshotLength; index++) {
        byXPath.push(describeNode(result.snapshotItem(index)));
    }

    const byCss = Array.from(document.querySelectorAll(selector), describeNode);
    return { byXPath, byCss };
}

describe('DOM equivalence (Chrome)', () => {
    let browser = null;
    let server = null;
    let page = null;

    beforeAll(async () => {
        server = await startServer(FIXTURE);
        browser = await chromium.launch({ channel: 'chrome', headless: true });
        page = await browser.newPage();
        await page.goto(`http://127.0.0.1:${server.address().port}/`);
    }, TIMEOUT);

    afterAll(async () => {
        await browser?.close();
        await new Promise((resolve) => server ? server.close(resolve) : resolve());
    }, TIMEOUT);

    EQUIVALENT.forEach((xPath) => {
        it(`selects the same elements for ${xPath}`, async () => {
            const { byXPath, byCss } = await page.evaluate(compareInPage, [xPath, x([xPath])]);

            expect(byXPath.length).toBeGreaterThan(0);
            expect(byCss).toEqual(byXPath);
        });
    });

    REJECTED.forEach(([xPath, naive]) => {
        it(`throws for ${xPath}, which differs from ${naive}`, async () => {
            const { byXPath, byCss } = await page.evaluate(compareInPage, [xPath, naive]);

            expect(byCss).not.toEqual(byXPath);
            expect(() => x([xPath])).toThrowError(/^Unsupported XPath: /);
        });
    });

    it('does not support the case-sensitive "s" flag', async () => {
        const isValid = await page.evaluate(() => {
            try {
                document.querySelector('[type="text" s]');
                return true;
            } catch {
                return false;
            }
        });

        // When this fails, Chrome supports `[attr="value" s]` and `x` can
        // emit it instead of throwing for case-insensitive attributes
        // (Firefox and Safari already support it).
        expect(isValid).toBe(false);
    });

    it('matches an <a> inside SVG in CSS but not in XPath', async () => {
        // A difference documented in the README: names shared by HTML and
        // SVG (`a`, `script`, `style`, `title`) cannot be rejected without
        // breaking common expressions. `*` is not affected, it matches
        // elements in every namespace in XPath too.
        const { byXPath, byCss } = await page.evaluate(compareInPage, ['//figure//a', x`//figure//a`]);

        expect(byXPath).toEqual([]);
        expect(byCss.length).toBe(1);
    });

    it('treats a form feed as a class separator in CSS but not in normalize-space', async () => {
        await page.setContent('<!DOCTYPE html><p class="a\fc"></p>');
        const xPath = '//p[contains(concat(" ", normalize-space(@class), " "), " c ")]';
        const { byXPath, byCss } = await page.evaluate(compareInPage, [xPath, x([xPath])]);

        // The only difference documented in the README.
        expect(byXPath).toEqual([]);
        expect(byCss.length).toBe(1);
    });
});
