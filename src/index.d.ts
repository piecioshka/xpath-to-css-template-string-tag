/**
 * Convert XPath to a CSS selector. Use as a tag for template literals or
 * call with a string. Throws an Error when the XPath has no exact CSS
 * equivalent ("Unsupported XPath: ...") or contains a part that is not
 * recognized ("Invalid or unsupported XPath: ...").
 */
export function x(
    strings: TemplateStringsArray | readonly string[] | string,
    ...values: unknown[]
): string;
