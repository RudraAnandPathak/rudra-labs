# Assets

```
public/
  images/projects/<slug>/   01-home.webp, 02-….webp, cover.*, logo.*  (png/jpg/webp)
  branding/  textures/  icons/   reserved for future use
  og.png                    1200×630 social preview (replace with your own artwork any time)
src/app/icon.svg            site favicon (unique to Rudra Labs)
```

Image dimensions are read at build time, so layout never shifts. Keep screenshots around 1600px wide, WebP, under ~200 KB. Alt text is generated as "Screenshot of <name>".

Fonts are self-hosted through `@fontsource-variable/sora` and `@fontsource-variable/hanken-grotesk`; there are no third-party font requests.
