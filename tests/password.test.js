import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Minimal in-memory DOM: just enough of `document` to load script.js and
// exercise the cross-field password check (setCustomValidity, submit/input
// listeners, hidden flag on #pw-error).
class El {
    constructor(id) {
        this.id = id;
        this.value = "";
        this.textContent = "";
        this.hidden = false;
        this._customValidity = "";
        this._listeners = {};
    }
    addEventListener(type, fn) {
        (this._listeners[type] ??= []).push(fn);
    }
    setCustomValidity(v) {
        this._customValidity = v;
    }
    get customValidity() {
        return this._customValidity;
    }
    // Forms need to find their child inputs; only the form El gets children.
    querySelector(sel) {
        return this._children?.[sel] ?? null;
    }
    reset() {
        this.resetCalled = true;
        for (const child of Object.values(this._children ?? {})) {
            child.value = "";
        }
    }
    dispatch(type) {
        for (const fn of this._listeners[type] ?? []) fn({ preventDefault() {} });
    }
    type(value) {
        this.value = value;
        this.dispatch("input");
    }
}

function buildDom({ omitStatus = false } = {}) {
    const form = new El("signup-form");
    form.resetCalled = false;
    const password = new El("password");
    const confirm = new El("confirm-password");
    const pwError = new El("pw-error");
    pwError.hidden = true;
    const honeypot = new El("company");
    const formStatus = omitStatus ? null : new El("form-status");
    if (formStatus) formStatus.hidden = true;
    form._children = {
        "#password": password,
        "#confirm-password": confirm,
        "input[name=company]": honeypot,
    };

    const documentStub = {
        querySelector: (sel) =>
            sel === "#password"
                ? password
                : sel === "#confirm-password"
                  ? confirm
                  : null,
        getElementById: (id) =>
            id === "signup-form"
                ? form
                : id === "pw-error"
                  ? pwError
                  : id === "form-status"
                    ? formStatus
                    : null,
    };
    return { documentStub, form, password, confirm, pwError, honeypot, formStatus };
}

function loadScript(options) {
    const { documentStub, form, password, confirm, pwError, honeypot, formStatus } =
        buildDom(options);
    const src = readFileSync(
        path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "script.js"),
        "utf8"
    );
    const fn = new Function("document", src);
    fn(documentStub);
    return { form, password, confirm, pwError, honeypot, formStatus };
}

test("matching passwords show honest demo feedback and reset the form (#24)", () => {
    const { form, password, confirm, pwError, formStatus } = loadScript();
    password.type("Sup3rSecret");
    confirm.type("Sup3rSecret");
    let prevented = false;
    // re-dispatch submit capturing preventDefault
    form._listeners["submit"].forEach((fn) =>
        fn({ preventDefault() { prevented = true; } })
    );
    assert.equal(prevented, true, "valid demo submit should prevent default navigation");
    assert.equal(formStatus.hidden, false, "form-status should be visible on valid submit");
    assert.equal(
        formStatus.textContent,
        "Thanks — this is a demo form; no data was sent.",
        "form-status should display the honest demo message"
    );
    assert.equal(form.resetCalled, true, "form.reset() should be called on valid submit");
    assert.equal(password.value, "", "password should be cleared after reset");
    assert.equal(confirm.value, "", "confirm-password should be cleared after reset");
    assert.equal(pwError.hidden, true, "error should stay hidden when passwords match");
});

test("mismatched passwords block submission and show the error", () => {
    const { form, password, confirm, pwError } = loadScript();
    password.type("Sup3rSecret");
    confirm.type("Sup3rSecre7"); // differs by one char
    let prevented = false;
    form._listeners["submit"].forEach((fn) =>
        fn({ preventDefault() { prevented = true; } })
    );
    assert.equal(prevented, true, "form submitted despite mismatched passwords");
    assert.equal(pwError.hidden, false, "error should be visible on mismatch");
    assert.notEqual(password.customValidity, "", "password field should carry custom validity");
    assert.notEqual(confirm.customValidity, "", "confirm field should carry custom validity");
});

test("fixing the confirm field clears the error as the user types", () => {
    const { password, confirm, pwError } = loadScript();
    password.type("Sup3rSecret");
    confirm.type("nope");
    assert.equal(pwError.hidden, false, "error should be visible while mismatched");
    confirm.type("Sup3rSecret"); // now they match
    assert.equal(pwError.hidden, true, "error should clear once passwords agree");
    assert.equal(password.customValidity, "", "custom validity should reset when matching");
});

test("empty fields do not trigger a premature error", () => {
    const { form, password, confirm, pwError } = loadScript();
    // both empty: password check must not flag an error (valid path still prevents native submit)
    let prevented = false;
    form._listeners["submit"].forEach((fn) =>
        fn({ preventDefault() { prevented = true; } })
    );
    assert.equal(prevented, true, "demo form prevents native action=\"#\" submit");
    assert.equal(pwError.hidden, true, "no error should show while both fields are empty");
    assert.equal(password.customValidity, "", "password field should have no custom validity when empty");
    assert.equal(confirm.customValidity, "", "confirm field should have no custom validity when empty");
});

test("filled honeypot blocks submit with silent success even when passwords match (#22)", () => {
    const { form, password, confirm, pwError, honeypot, formStatus } = loadScript();
    password.type("Sup3rSecret");
    confirm.type("Sup3rSecret");
    honeypot.value = "Acme Bot Corp";
    let prevented = false;
    form._listeners["submit"].forEach((fn) =>
        fn({ preventDefault() { prevented = true; } })
    );
    assert.equal(prevented, true, "honeypot submission should be blocked");
    assert.equal(formStatus.hidden, false, "form-status should be visible on honeypot silent success");
    assert.equal(
        formStatus.textContent,
        "Thanks — this is a demo form; no data was sent.",
        "form-status should display the silent-success message"
    );
    assert.equal(form.resetCalled, false, "honeypot submission should not reset the form");
    assert.equal(pwError.hidden, true, "pw-error should remain hidden when passwords match");
});

test("valid non-honeypot submit is blocked with honest feedback and resets the form (#24)", () => {
    const { form, password, confirm, pwError, honeypot, formStatus } = loadScript();
    password.type("Sup3rSecret");
    confirm.type("Sup3rSecret");
    honeypot.value = "";
    let prevented = false;
    form._listeners["submit"].forEach((fn) =>
        fn({ preventDefault() { prevented = true; } })
    );
    assert.equal(prevented, true, "valid human submission should prevent default navigation");
    assert.equal(formStatus.hidden, false, "form-status should be visible on valid submit");
    assert.equal(
        formStatus.textContent,
        "Thanks — this is a demo form; no data was sent.",
        "form-status should display the honest demo message"
    );
    assert.equal(form.resetCalled, true, "form.reset() should be called on valid submit");
    assert.equal(password.value, "", "password should be cleared after reset");
    assert.equal(confirm.value, "", "confirm-password should be cleared after reset");
    assert.equal(pwError.hidden, true, "pw-error should stay hidden when passwords match");
});

test("successful submit does not touch #pw-error (#24)", () => {
    const { form, password, confirm, pwError } = loadScript();
    password.type("Sup3rSecret");
    confirm.type("Sup3rSecret");
    assert.equal(pwError.hidden, true, "pw-error should start hidden");
    let prevented = false;
    form._listeners["submit"].forEach((fn) =>
        fn({ preventDefault() { prevented = true; } })
    );
    assert.equal(prevented, true, "valid submit should prevent default navigation");
    assert.equal(pwError.hidden, true, "pw-error must remain hidden after successful submit");
    assert.equal(password.customValidity, "", "password customValidity should stay clear");
    assert.equal(confirm.customValidity, "", "confirm customValidity should stay clear");
});

test("filled honeypot with missing #form-status element still blocks without throwing (#22)", () => {
    const { form, password, confirm, honeypot } = loadScript({ omitStatus: true });
    password.type("Sup3rSecret");
    confirm.type("Sup3rSecret");
    honeypot.value = "Spam LLC";
    let prevented = false;
    assert.doesNotThrow(() => {
        form._listeners["submit"].forEach((fn) =>
            fn({ preventDefault() { prevented = true; } })
        );
    });
    assert.equal(prevented, true, "honeypot submission should still be blocked when #form-status is absent");
});
