'use strict';

const { JSDOM } = require('jsdom');
const { x } = require('./../../../src/index');
const { FIXTURE, EQUIVALENT, REJECTED } = require('./../../fixtures/dom');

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

describe('DOM equivalence (jsdom)', () => {
    EQUIVALENT.forEach((xPath) => {
        it(`selects the same elements for ${xPath}`, () => {
            const expected = byXPath(xPath);
            const actual = byCss(x([xPath]));

            expect(expected.length).toBeGreaterThan(0);
            expect(describeNodes(actual)).toEqual(describeNodes(expected));
            expect(actual).toEqual(expected);
        });
    });

    REJECTED.forEach(([xPath]) => {
        it(`throws a readable error for ${xPath}`, () => {
            expect(() => x([xPath]))
                .toThrowError(/Invalid or unsupported XPath/);
        });
    });
});
