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

## Spam mitigation

Spam mitigation is intentionally limited to the visually-hidden `company`
honeypot — there is no client-side time-to-fill check by design. Because this
is a static front-end demo, a time-to-fill heuristic would false-positive real
users on slow devices, password-manager autofills, and jittery fills without
protecting any real resource. If this form ever gains a backend, pair the
honeypot with a server-side rate limiter, bot-score check, or time-to-fill
validation, and wire `action` to the real endpoint.

Photo by [Halie West](https://unsplash.com/photos/25xggax4bSA) on [Unsplash](https://unsplash.com/@haliewestphoto)
