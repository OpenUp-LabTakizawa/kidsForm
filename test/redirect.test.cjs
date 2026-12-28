const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const source = readFileSync(require("node:path").join(__dirname, "../src/redirect.js"), "utf8");

async function simulate(search, status, mode = "ok") {
    const modal = { style: {} };
    const message = { textContent: "" };
    const location = { search, href: "https://example.test/kidsForm/" + search };
    let onLoad;
    let calls = 0;
    const logs = [];
    const window = { location };
    const document = {
        getElementById: id => id === "myModal" ? modal : {},
        querySelector: selector => {
            assert.equal(selector, ".form-container");
            return message;
        },
        addEventListener: (name, callback) => {
            assert.equal(name, "DOMContentLoaded");
            onLoad = callback;
        },
    };
    vm.runInNewContext(source, {
        URL, URLSearchParams, window, document,
        console: { log: (...args) => logs.push(args), error: () => {} },
        fetch: async (_url, options) => {
            calls++;
            assert.equal(options.method, "POST");
            assert.equal(JSON.parse(options.body).input, new URLSearchParams(search).get("id"));
            if (mode === "network") throw new Error("fake network failure");
            return { ok: mode !== "http", json: async () => ({ output: status }) };
        },
    });
    await onLoad();
    return { modal, message, location, calls, logs };
}

for (const [status, page] of [
    ["一般応募", "applied_form"],
    ["キャンセル待ち応募", "waitlist_form"],
    ["応募済", "app_already"],
    ["応募締切", "app_closed"],
]) {
    test("preserves encoded input for " + page, async () => {
        const id = "fake&ID=+";
        const displayName = "テスト# A&B+";
        const search = "?" + new URLSearchParams({ id, displayname: displayName });
        const result = await simulate(search, status);
        const destination = new URL(result.location.href);
        assert.equal(destination.pathname, "/kidsForm/pages/" + page);
        assert.equal(destination.searchParams.get("id"), id);
        assert.equal(destination.searchParams.get("displayname"), displayName);
        assert.equal(destination.searchParams.size, 2);
        assert.equal(result.calls, 1);
        assert.deepEqual(result.logs, []);
    });
}

for (const search of ["", "?id=fake", "?id=&displayname=fake"]) {
    test("rejects missing parameters: " + search, async () => {
        const result = await simulate(search, "一般応募");
        assert.equal(result.calls, 0);
        assert.equal(result.modal.style.display, "block");
    });
}

for (const mode of ["unknown", "network", "http"]) {
    test("does not redirect on " + mode, async () => {
        const search = "?id=fake&displayname=fake";
        const result = await simulate(search, "unknown", mode);
        assert.equal(result.location.href, "https://example.test/kidsForm/" + search);
        assert.match(result.message.textContent, /応募状況を確認できませんでした/);
    });
}
