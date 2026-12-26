# SEPA GiroCode (DE)

A 100% offline, privacy-first **EPC069-12 (SEPA Credit Transfer QR / GiroCode)** generator for Germany (`DE`) and SEPA/EEA EUR payments. Built for invoices (`Rechnungen`), clubs (`Vereine`), and associations with crisp SVG and PNG export and zero cloud upload.

- **Live Web App**: https://peterkuo.github.io/de-sepa-qr/
- **Public Directory**: https://peterkuo.github.io/webApps/

## Features

- **EPC069-12 v002 (UTF-8, ECC M)**: Generates standard GiroCodes compliant with European Payments Council EPC069-12 (`BCD`, `002`, `1`, `SCT`).
- **Live Validation**: ISO 7064 Mod 97-10 IBAN check across 37 SEPA countries, optional 8/11-char BIC validation, EUR amount parsing (supports both `25,00` and `25.00`), ISO 11649 `RF` structured reference check, and 331-byte UTF-8 payload cap enforcement.
- **Crisp SVG & PNG Export**: Pure `#000000` on `#ffffff` with 4-module quiet zone for reliable banking app scanning (`Sparkasse`, `Volksbank`, `ING`, `DKB`, `N26`, etc.).
- **Local Draft & Saved Recipients**: Auto-saves the current draft and up to 8 frequent recipients in `localStorage` only.
- **100% Offline & Zero Tracking**: No external CDNs, no runtime requests, standalone downloadable `offline.html`.

## Region Scope & Disclaimer

- **(A) Region-locked (`DE`)**: Tailored for German invoices and SEPA/EEA EUR transfers (`data-region="DE"`). UI supports German (`de`) and English (`en`), falling back safely to `en`.
- Generated locally for reference only — not formal banking, legal, or tax advice. Always verify recipient details in your banking app before sending.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/de-sepa-qr/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input and actions. Local previews, offline launches and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it.

With the page focused, use `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a fixed offline single-file copy.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
