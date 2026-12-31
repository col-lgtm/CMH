# Cunliffe Hall website

Migration copy of the existing Cunliffe Hall website on ChatGPT Sites. Node.js 22 or newer. No packages need installing.

## Preview and publish

Run `node build.mjs` to generate `dist`. Create a private GitHub repository for these source files. Connect that repository and its main branch to a Cloudflare Pages project. Select the framework preset None, set the build command to `node build.mjs`, and set the output directory to `dist`.

The site is served at https://www.cunliffehall.co.uk. The domain stays at names.co.uk, where the `www` record points to `cunliffe-hall-chorley.pages.dev` and the bare domain forwards to `www`. Leave the mail records there alone. Set `SITE_INDEXABLE=false` to hide the site from search engines.

The booking email is set in `details.json` (Phone, email and notices in Pages CMS). The enquiry form writes an email to it, which the visitor sends from their own email app. The address also shows in the footer, contact details and business data. Leave it blank to go back to phone and Facebook only.

## Editing the website

Sign in at https://app.pagescms.org/ and open this repository. Press Save and the website updates by itself, usually within a couple of minutes.

- **What's on:** press Add, then fill in the name and date. Past events disappear by themselves.
- **Gallery photos:** add, caption, reorder or remove photos.
- **Phone, email and notices:** change the phone number everywhere at once, set the booking email, or show a notice on every page.
- **Lodges that meet here:** the list on the Freemasonry page.
- **Main pages** and **Pages for Google searches:** the heading, opening sentence and main photo of each page.

Nothing is lost by a mistake. Every save is kept in the repository history and can be undone. A faulty event is left out and does not stop the site publishing.

To let someone else edit, invite them by email from Collaborators in Pages CMS.

## Visitor stats

Cloudflare Web Analytics is switched on for the Pages project. Presses of the call and email buttons show there as visits to `/click/call/` and `/click/email/`.
