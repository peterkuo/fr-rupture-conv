# French Severance Calc (FR) — Rupture Conventionnelle

A 100% offline, client-side calculator for French mutual termination (*Rupture Conventionnelle*, Code du travail) estimating the statutory minimum severance payout, 2026 social/tax breakdown, and the official cooling-off and DREETS approval timeline.

Live app: [https://peterkuo.github.io/fr-rupture-conv/](https://peterkuo.github.io/fr-rupture-conv/) · Public directory: [https://peterkuo.github.io/webApps/](https://peterkuo.github.io/webApps/)

## Jurisdiction & Disclaimer

- **Region**: France (`FR`) — French permanent employment contracts (CDI) governed by the French *Code du travail* (mainland France 11 national public holidays).
- **Indicative estimate only**: Calculations run locally in your browser and do **not** constitute legal or tax advice. Always verify your *Convention collective*, which may set a higher minimum than the statutory floor.
- **2026 statutory references**:
  - Statutory floor: `1/4` month of reference salary per year up to 10 years, `1/3` month per year beyond 10 years, prorated by completed months (Art. L1234-9, R1234-2, L1237-13).
  - Reference salary helper: higher of 12-month gross average or 3-month gross average with pro-rated annual bonuses (Art. R1234-4).
  - Timeline: 15 calendar days cooling-off (*délai de rétractation*, Art. L1237-13, extended under Art. R1231-1 if ending on Sat/Sun/public holiday) + 15 working days (*jours ouvrables*, Mon–Sat excluding public holidays) DREETS homologation (Art. L1237-14).
  - 2026 social & tax constants: PASS `€48,060` (2 PASS = `€96,120`, 6 PASS = `€288,360`, 10 PASS = `€480,600`), 9.7% CSG/CRDS on supra-legal payout, 40% employer contribution (*contribution patronale*, LFSS 2026) on the social-security-exempt portion.

## Languages & Privacy

- **UI languages**: French (`fr`) and English (`en`), with automatic fallback to `en` for other browser locales (Category A region-restricted tool for France).
- **Privacy**: All inputs stay in your browser's `localStorage`. Nothing is uploaded. Share links encode only numeric parameters in the URL hash (`#`).
- **Page views**: On the official site only, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under `/fr-rupture-conv/` without URL parameters, fragments, or user inputs.

## Updates & Offline Use

- Browser tabs check for updates when opened. Installed home-screen apps update only when you tap **? → Check for updates and install**.
- Press `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a standalone fixed `offline.html` copy.

## Development

Use Node.js 22.15+ or 24+ and Git from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
