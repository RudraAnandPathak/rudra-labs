# Testing
- `npm test`: 14 unit tests (ephemeris vs reference values, data integrity, CSV parsing).
- `tests/e2e.py`: 63 Playwright checks — desktop, mobile (390px), and a no-WebGL browser; all routes, search, journeys, quiz, tools, console errors.
Last run: 63/63 pass. Not covered: real GPU rendering, Safari/Firefox, screen readers.
