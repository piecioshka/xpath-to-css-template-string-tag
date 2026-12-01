'use strict';

// Shared by the jsdom tests and the browser tests. Every selector produced
// by `x` has to select exactly the same elements as the XPath it came from.
// The fixture is built to catch approximations: non-adjacent siblings,
// class lists in a different order or separated by a tab or a newline, ids
// with dots, mixed element types under one parent, attribute values that
// differ only in case (CSS compares `type`, `lang`, etc. case-insensitively
// in HTML documents), SVG and MathML elements (an unprefixed name in XPath
// matches only HTML elements), etc.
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
            <p class="a\tc">tab</p>
            <p class="a
c">newline</p>
            <p class="c">only c</p>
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
    <section data-role="main side" id="a.b" lang="EN">
        <div id="1st">digit id</div>
        <div id="x y">space id</div>
        <a href="/docs/intro" target="_BLANK">docs</a>
        <a href="/blog" target="_blank">blog</a>
    </section>
    <section lang="en" id="lower">
        <a href="/DOCS">upper docs</a>
    </section>
    <form method="POST">
        <input type="text" name="q">
        <input type="TEXT" name="Q">
        <input type="checkbox" name="c">
    </form>
    <figure id="chart">
        <svg viewBox="0 0 10 10"><rect width="5" height="5"></rect><a href="/svg-link"><text>label</text></a></svg>
        <math><mi>x</mi></math>
        <figcaption>chart</figcaption>
    </figure>
</body>
</html>`;

// Each of these has to select exactly the same elements as CSS.
const EQUIVALENT = [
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
    '//p[contains(concat(" ", @class, " "), " c ")]',
    '//*[contains(concat(" ", @class, " "), " c ")]',
    '//h1/following-sibling::p[contains(concat(" ", @class, " "), " c ")]',
    '//p[contains(concat(" ", normalize-space(@class), " "), " c ")]',
    '//p[contains(concat(" ", normalize-space(@class), " "), " a ")]',
    '//p[contains(@class, "a b")]',
    '//*[@id="main"]//p',
    '//*[@id="a.b"]/div',
    '//div[@id="1st"]',
    '//div[@id="x y"]',
    '//section[@data-role="main side"]/a',
    '//a[contains(@href, "docs")]',
    '//input[@name="q"]',
    '//ul/li[2]',
    '//ul/li[1]',
    '//ul/li[last()]',
    '//ul/*[2]',
    '//ul/*[last()]',
    '//ul/*[1]',
    '//ul//*',
    '//figure//*',
    '//ul/*',
    '//li',
    '//article/h1 | //ul/li[1]',
    '/html/body/ul',
    '/*',
    'id("main")/article/p',
    'id("list")//li[@class="a"]'
];

// These have no exact CSS equivalent in an HTML document and `x` has to
// throw. Each one selects different elements than the naive selector next
// to it, which proves that the error is not overcautious.
const REJECTED = [
    ['//input[@type="text"]', 'input[type="text"]'],
    ['//section[@lang="en"]', 'section[lang="en"]'],
    ['//form[@method="post"]', 'form[method="post"]'],
    ['//a[@target="_blank"]', 'a[target="_blank"]'],
    ['//input[contains(@type, "text")]', 'input[type*="text"]'],
    ['//figure/svg', 'figure > svg'],
    ['//svg/rect', 'svg > rect'],
    ['//math/mi', 'math > mi']
];

module.exports = { FIXTURE, EQUIVALENT, REJECTED };
