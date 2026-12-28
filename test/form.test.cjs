const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { join } = require("node:path");

for (const file of ["applied_form.html", "waitlist_form.html"]) {
    const html = readFileSync(join(__dirname, "../pages", file), "utf8")
        .replace(/<!--[\s\S]*?-->/g, "");
    test(file + " has unique IDs and correctly associated participant labels", () => {
        const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
        assert.equal(new Set(ids).size, ids.length);
        for (const [, id] of html.matchAll(/<label\s+for="([^"]+)"/g)) {
            assert.ok(ids.includes(id), "missing label target " + id);
        }
        const participantIds = [...html.matchAll(/<select id="([^"]+)" name="entry\.(?:757279909|689062288)"/g)]
            .map(match => match[1]);
        assert.equal(participantIds.length, 2);
        assert.equal(new Set(participantIds).size, 2);
        for (const id of participantIds) assert.ok(html.includes('for="' + id + '"'));
    });
    test(file + " loads duplicate-submit protection", () => {
        assert.match(html, /<script src="\.\.\/src\/disableSubmitButton\.js"><\/script>/);
    });
}

test("allows the first native submission and prevents subsequent submissions", () => {
    const button = { disabled: false, textContent: "応募する" };
    let submitListener;
    let manualSubmissions = 0;
    const form = {
        querySelector: () => button,
        addEventListener: (name, listener) => {
            assert.equal(name, "submit");
            submitListener = listener;
        },
        submit: () => { manualSubmissions++; },
    };
    const source = readFileSync(join(__dirname, "../src/disableSubmitButton.js"), "utf8");
    vm.runInNewContext(source, {
        document: {
            querySelector: () => form,
            addEventListener: (name, listener) => {
                assert.equal(name, "DOMContentLoaded");
                listener();
            },
        },
    });
    let prevented = 0;
    const event = { preventDefault: () => { prevented++; } };
    submitListener(event);
    assert.equal(prevented, 0, "the original browser submission must continue");
    assert.equal(button.disabled, true);
    assert.equal(manualSubmissions, 0);
    submitListener(event);
    assert.equal(prevented, 1);
    assert.equal(manualSubmissions, 0);
});
