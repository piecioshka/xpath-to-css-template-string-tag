/**
 * Convert XPath to a CSS selector. Use as a tag for template literals or
 * call with a string. Throws an Error when the XPath has no CSS equivalent.
 */
export function x(
    strings: TemplateStringsArray | readonly string[] | string,
    ...values: unknown[]
): string;
