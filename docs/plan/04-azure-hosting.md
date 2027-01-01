# 4. Hosting on Azure Static Web Apps

Status: **planned**, not started.

## Fit
`npm run build` makes one static `dist/index.html` (about 5 MB, 1.8 MB gzipped)
with no server side. The Free plan allows 250 MB per app, 100 GB of bandwidth a
month and 2 custom domains
([quotas](https://learn.microsoft.com/azure/static-web-apps/quotas), read through
search; check before relying on them).

## Steps
Owner, in Azure and GitHub:
1. Create a Static Web App on the Free plan. For the deployment source pick
   "Other", so that Azure does not commit its own workflow to the repository.
2. Copy its deployment token and save it as the repository's Actions secret
   `AZURE_STATIC_WEB_APPS_API_TOKEN`. Never commit it or paste it into a chat.

In the repository:
3. Add `.github/workflows/deploy.yml`, run on pushes to `main`: Node 22,
   `npm ci`, `npm test`, `npm run build`, then `Azure/static-web-apps-deploy@v1`
   with `action: upload`, `app_location: dist`, `output_location: ""`,
   `skip_app_build: true`.
4. Open the site and check that it loads, plays, and locks the mouse.
5. Put the URL in the top-level README.

Building in the workflow keeps the Node version under our control (Vite 8 needs
20.19 or newer) and stops a failing test from being deployed.

## Worth knowing
- The site is public to anyone with the URL.
- Progress and slider values are kept per web address, so they do not follow
  from the current playable copy to the new one.

## Not verified
- The portal wording in steps 1 and 2.
- Whether this setup can push a workflow file; if not, the owner adds it by hand.

## Possible later
- A custom domain.
- A preview site for each pull request (the Free plan allows 3).
- An ordinary Vite build for Azure, so that repeat visits can cache the assets.
