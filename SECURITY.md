# Security

SHAPEIT is a static page: no accounts, no server, no cookies, no tracking and no third-party code.

- Content Security Policy allows only the site's own scripts, styles and fonts; no inline scripts, no eval.
- Trusted Types are required: HTML is written through one policy that rejects script-like markup.
- Settings in localStorage are validated on read (hex colours, clamped numbers).
- Every dependency is vendored: two OFL fonts and Lenis (MIT), no CDN.

Found a problem? Report it privately through [a security advisory](https://github.com/denysovski/SHAPEIT/security/advisories/new).
