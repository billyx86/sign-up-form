# sign-up-form
A sign-up form design.

**Front-end-only demo.** There is no backend: the form intentionally keeps
`action="#"` with `method="post"` (so no field value ever lands in the URL),
and submitting sends nothing anywhere. The "Log in" link was removed for the
same reason — a dead `href="#"` control is not a working feature. If this
ever gains a real handler, the `action` should point at it (and the spec
test that pins `action="#"` must be updated with it).

`script.js` binds to `#signup-form` by ID so `action` can change freely.
Password-mismatch feedback is announced via `#pw-error` (`role="alert"`,
`aria-live="assertive"`) linked from both password inputs with `aria-describedby`.
A visually-hidden honeypot (`company`) silently swallows bot submissions with a
polite `#form-status` acknowledgement while leaving human submissions unaffected.

Photo by [Halie West](https://unsplash.com/photos/25xggax4bSA) on [Unsplash](https://unsplash.com/@haliewestphoto)
