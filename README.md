# Cunliffe Hall website

Migration copy of the existing Cunliffe Hall website on ChatGPT Sites. Node.js 22 or newer. No packages need installing.

## Preview and publish

Run `node build.mjs` to generate `dist`. Create a private GitHub repository for these source files. Connect that repository and its main branch to a Cloudflare Pages project. Select the framework preset None, set the build command to `node build.mjs`, and set the output directory to `dist`.

Preview builds include noindex directives. Verify the preview before attaching the hall domain and preserve existing mail records during DNS changes. Set `SITE_ORIGIN` to the final HTTPS origin and `SITE_INDEXABLE=true` when approved for search indexing. Before launch, confirm photo permissions and the privacy details.

The enquiry page uses the hall's existing phone and Facebook contact until `BOOKING_EMAIL` is set to its confirmed booking inbox. With that variable set, the form prepares an email in the visitor's email app.

## Editing the website

Sign in at https://app.pagescms.org/ and open this repository. Press Save and the website updates by itself, usually within a couple of minutes.

- **What's on:** press Add, then fill in the name and date. Past events disappear by themselves.
- **Gallery photos:** add, caption, reorder or remove photos.
- **Phone, email and notices:** change the phone number everywhere at once, set the booking email, or show a notice on every page.
- **Lodges that meet here:** the list on the Freemasonry page.
- **Main pages** and **Pages for Google searches:** the heading, opening sentence and main photo of each page.

Nothing is lost by a mistake. Every save is kept in the repository history and can be undone. A faulty event is left out and does not stop the site publishing.

To let someone else edit, invite them by email from Collaborators in Pages CMS.
