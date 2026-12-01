'use strict';

const { JSDOM } = require('jsdom');
const { x } = require('./../../../src/index');

// Every selector produced by `x` has to select exactly the same elements
// as the XPath it came from. The fixture is built to catch approximations:
// non-adjacent siblings, class lists in a different order, ids with dots,
// mixed element types under one parent, etc.
const FIXTURE = `<!DOCTYPE html>
<html>
<body>
    <main id="main">
        <article>
            <h1>Title</h1>
            <div>not a paragraph</div>
            <p class="lead">first</p>
            <p>second</p>
            <span>between</span>
            <p class="a b">third</p>
            <p class="b a">fourth</p>
            <p class="a b c">fifth</p>
        </article>
        <article>
            <h1>Next</h1>
            <p class="lead extra">adjacent</p>
            <h2>Sub</h2>
            <p>under sub</p>
        </article>
        <p>before heading</p>
        <h1>Late</h1>
    </main>
    <ul id="list">
        <span>0</span>
        <li class="a">1</li>
        <li>2</li>
        <li class="a">3</li>
        <li class="a">4</li>
        <span>5</span>
    </ul>
    <section data-role="main side" id="a.b">
        <div id="1st">digit id</div>
        <div id="x y">space id</div>
        <a href="/docs/intro">docs</a>
        <a href="/blog">blog</a>
    </section>
</body>
</html>`;

const { window } = new JSDOM(FIXTURE);
const { document } = window;

function byXPath(xPath) {
    const result = document.evaluate(
        xPath,
        document,
        null,
        window.XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
        null
    );
    const nodes = [];

    for (let index = 0; index < result.snapshotLength; index++) {
        nodes.push(result.snapshotItem(index));
    }

    return nodes;
}

function byCss(selector) {
    return Array.from(document.querySelectorAll(selector));
}

function describeNodes(nodes) {
    return nodes.map((node) => node.outerHTML.split('\n')[0]);
}

describe('DOM equivalence', () => {
    const expressions = [
        '//h1/following-sibling::p',
        '//h1/following-sibling::*',
        '//h1/following-sibling::*[1]',
        '//h1/following-sibling::p[last()]',
        '//h1/following-sibling::*[last()]',
        '//h1/following-sibling::p[@class="lead"]',
        '//h1/following-sibling::p/following-sibling::span',
        '//p[@class="a b"]',
        '//p[@class="lead"]',
        '//p[contains(concat(" ", @class, " "), " a ")]',
        '//p[contains(@class, "a b")]',
        '//*[@id="main"]//p',
        '//*[@id="a.b"]/div',
        '//div[@id="1st"]',
        '//div[@id="x y"]',
        '//section[@data-role="main side"]/a',
        '//a[contains(@href, "docs")]',
        '//ul/li[2]',
        '//ul/li[1]',
        '//ul/li[last()]',
        '//ul/*[2]',
        '//ul/*[last()]',
        '//ul/*[1]',
        '//ul//*',
        '//ul/*',
        '//li',
        '//article/h1 | //ul/li[1]',
        '/html/body/ul',
        '/*',
        'id("main")/article/p',
        'id("list")//li[@class="a"]'
    ];

    expressions.forEach((xPath) => {
        it(`selects the same elements for ${xPath}`, () => {
            const expected = byXPath(xPath);
            const actual = byCss(x([xPath]));

            expect(expected.length).toBeGreaterThan(0);
            expect(describeNodes(actual)).toEqual(describeNodes(expected));
            expect(actual).toEqual(expected);
        });
    });
});
