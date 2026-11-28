import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const css = readFileSync(path.join(root, "style.css"), "utf8");

// Return the first rule whose selector list matches `selectorTest`.
function ruleFor(selectorTest) {
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(css)) !== null) {
        if (selectorTest.test(m[1].trim())) {
            return { selector: m[1].trim(), body: m[2] };
        }
    }
    return null;
}

test("the submit button has a :focus-visible rule with a visible indicator (#11)", () => {
    const rule = ruleFor(/\bbutton\s*:focus-visible\b/);
    assert.ok(rule, "no `button:focus-visible` rule in style.css");
    assert.match(
        rule.body,
        /outline|box-shadow/,
        "the button :focus-visible rule must draw a visible indicator (outline or box-shadow)"
    );
});

test("the header credit links have a :focus-visible rule with a visible indicator (#11)", () => {
    const rule = ruleFor(/\ba\s*:focus-visible\b/);
    assert.ok(rule, "no `a:focus-visible` rule in style.css");
    assert.match(
        rule.body,
        /outline|box-shadow/,
        "the link :focus-visible rule must draw a visible indicator (outline or box-shadow)"
    );
});

test("the 'Norse Bold' @font-face declares format() so unsupported files are skipped (#17)", () => {
    const rule = ruleFor(/^@font-face$/);
    assert.ok(rule, "no `@font-face` rule in style.css");
    assert.match(
        rule.body,
        /format\(\s*["']?opentype["']?\s*\)/,
        "the `@font-face` src must carry a format() hint (the file is a .otf, so format(\"opentype\"))"
    );
});

test("the 'Norse Bold' @font-face declares font-display: swap so the heading is not blocked on font load (#17)", () => {
    const rule = ruleFor(/^@font-face$/);
    assert.ok(rule, "no `@font-face` rule in style.css");
    assert.match(
        rule.body,
        /font-display\s*:\s*swap/,
        "the `@font-face` rule must set font-display: swap so the fallback face renders immediately"
    );
});

test("fieldset legends have styling matching the uppercase label aesthetic (#16)", () => {
    const rule = ruleFor(/^legend$/);
    assert.ok(rule, "no `legend` rule in style.css");
    assert.match(
        rule.body,
        /font-size\s*:/,
        "the legend rule should set an explicit font-size"
    );
    assert.match(
        rule.body,
        /text-transform\s*:\s*uppercase/,
        "the legend rule should match the uppercase label style"
    );
});

// Extract the body of the narrow-viewport @media block (handles nested braces).
function mobileMediaBlock() {
    const match = /@media[^{]*(?:max-width|min-width)[^{]*700[^{]*\{/i.exec(css);
    if (!match) return null;
    let depth = 1;
    let i = match.index + match[0].length;
    const start = i;
    while (i < css.length && depth > 0) {
        if (css[i] === "{") depth++;
        else if (css[i] === "}") depth--;
        i++;
    }
    return depth === 0 ? css.slice(start, i - 1) : null;
}

function ruleIn(block, selectorTest) {
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(block)) !== null) {
        if (selectorTest.test(m[1].trim())) {
            return { selector: m[1].trim(), body: m[2] };
        }
    }
    return null;
}

test("a narrow-viewport @media query exists for mobile screens (#15)", () => {
    assert.match(
        css,
        /@media[^{]*(max-width|min-width)[^{]*700/i,
        "expected a @media query targeting narrow viewports (<= 700px)"
    );
    const block = mobileMediaBlock();
    assert.ok(block && block.trim().length > 0, "the narrow-viewport @media block must contain rules");
});

test("the mobile layout stacks .main-container vertically without fixed viewport-unit sizing (#15)", () => {
    const block = mobileMediaBlock();
    assert.ok(block, "missing narrow-viewport @media block");
    const rule = ruleIn(block, /^\.main-container$/);
    assert.ok(rule, "no `.main-container` rule inside the mobile @media query");
    assert.match(
        rule.body,
        /flex-direction\s*:\s*column/,
        "`.main-container` must stack splash and content vertically (flex-direction: column) on mobile"
    );
    assert.match(
        rule.body,
        /width\s*:\s*100%/,
        "`.main-container` must cap width at 100% on mobile instead of a fixed viewport-height width"
    );
    assert.match(
        rule.body,
        /height\s*:\s*auto/,
        "`.main-container` must allow natural vertical height (height: auto) on mobile"
    );
    assert.doesNotMatch(
        rule.body,
        /\d+\s*vh\b/i,
        "`.main-container` must not force fixed vh sizing inside the mobile @media query"
    );
});

test("the mobile layout lets body scroll naturally instead of forcing height: 100vh (#15)", () => {
    const block = mobileMediaBlock();
    assert.ok(block, "missing narrow-viewport @media block");
    const rule = ruleIn(block, /^body$/);
    assert.ok(rule, "no `body` rule inside the mobile @media query");
    assert.match(
        rule.body,
        /height\s*:\s*auto/,
        "`body` must neutralize fixed height with `height: auto` on mobile so the page can scroll"
    );
    assert.match(
        rule.body,
        /overflow\s*:\s*visible/,
        "`body` must keep `overflow: visible` on mobile"
    );
    assert.doesNotMatch(
        rule.body,
        /\bheight\s*:\s*100vh\b/i,
        "`body` must not hard-force `height: 100vh` at mobile widths"
    );
});

test("the mobile layout stacks form fieldsets in a single column and fits the submit button (#15)", () => {
    const block = mobileMediaBlock();
    assert.ok(block, "missing narrow-viewport @media block");
    const fieldsetRule = ruleIn(block, /^fieldset$/);
    assert.ok(fieldsetRule, "no `fieldset` rule inside the mobile @media query");
    assert.match(
        fieldsetRule.body,
        /flex-direction\s*:\s*column/,
        "`fieldset` must stack form fields in a single column on mobile"
    );
    const buttonRule = ruleIn(block, /^button$/);
    assert.ok(buttonRule, "no `button` rule inside the mobile @media query");
    assert.match(
        buttonRule.body,
        /width\s*:\s*100%/,
        "submit `button` should span full width on mobile without overflowing"
    );
    assert.match(
        buttonRule.body,
        /margin-left\s*:\s*0/,
        "submit `button` should drop desktop left margin on mobile"
    );
});
