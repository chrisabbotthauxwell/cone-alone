# 4. Hosting on Azure Static Web Apps

Status: **infrastructure created; app not yet confirmed deployed**.

## Where it stands (2027-01-02)
The owner has run the bootstrap, and the infrastructure workflow created the
Static Web App `cone-alone` in East US 2, at
`https://wonderful-tree-060e5d40f.6.azurestaticapps.net`.

Left, from [the first-run steps](../../infra/README.md):
1. Save the deployment token as a secret (step 4), if not already done. Piping
   `az` straight into `gh secret set` hung once, cause unknown; reading the token
   into a shell variable first separates the two commands.
2. Deploy, then check the site loads, plays and locks the mouse.
3. Put the address in the top-level README and mark this section done.

## Decisions (owner)
- The infrastructure is Bicep in `infra/`, not set up by hand in the portal.
- A workflow creates and updates it.
- The app deploys on merge to `main`, CI/CD style.
- The deployment token is a GitHub Actions secret, with written instructions.

## Fit
`npm run build` makes one static `dist/index.html` (about 5 MB, 1.8 MB gzipped)
with no server side. The Free plan allows 250 MB per app, 100 GB of bandwidth a
month, 2 custom domains and 3 preview environments
([quotas](https://learn.microsoft.com/azure/static-web-apps/quotas)).

## What gets built
| File | Job |
| --- | --- |
| `infra/main.bicep`, `main.bicepparam` | One `Microsoft.Web/staticSites` (2024-04-01), Free, with no repository linked, so Azure writes no workflow of its own |
| `infra/bootstrap.sh` | Run once by the owner: see below |
| `infra/README.md` | The first-run steps, including the token secret |
| `.github/workflows/infra.yml` | Changes under `infra/`: a pull request compiles the Bicep; a merge to `main` runs what-if, then deploys |
| `.github/workflows/ci.yml` | Every pull request: `npm ci`, `npm test`, `npm run build` |
| `.github/workflows/deploy.yml` | Merge to `main`: the same checks, then `Azure/static-web-apps-deploy@v1` uploads `dist/` (`skip_app_build: true`, `output_location: ""`) |

## Bootstrap
A workflow cannot sign in to Azure until something in Azure trusts it, so one
script is run by hand, once, with `az` and `gh` signed in. It:

1. Registers the `Microsoft.Web` provider.
2. Creates `rg-cone-alone` for the app and `rg-cone-alone-identity` for the
   identity, so the workflow cannot change who it trusts.
3. Creates a user-assigned managed identity with a federated credential for this
   repository's `main` branch. No password or key is stored anywhere.
4. Gives it Contributor on `rg-cone-alone` only.
5. Saves the client, tenant and subscription ids as repository variables.

It must be safe to run twice.

The repository was created after 15 July 2026, so GitHub's sign-in subject
includes numeric ids
([docs](https://docs.github.com/actions/reference/security/oidc#immutable-subject-claims)):

```
repo:chrisabbotthauxwell@6498156/cone-alone@1520737600:ref:refs/heads/main
```

The older `repo:owner/name:...` form, still in many guides, would be refused.

## First run
1. Merge the files. Until steps 2 to 4 are done, both workflows skip Azure and
   say why, rather than fail.
2. Run `infra/bootstrap.sh`.
3. Run the infrastructure workflow (`gh workflow run infra.yml`).
4. Save the token, without it appearing on screen:
   ```bash
   az staticwebapp secrets list --name cone-alone --resource-group rg-cone-alone --query properties.apiKey -o tsv | gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN --repo chrisabbotthauxwell/cone-alone
   ```
5. Run the deploy workflow, open the site, check that it loads, plays and locks
   the mouse, and put the URL in the top-level README.

## Proposed defaults (change if wanted)
- Region East US 2, choosable at bootstrap and kept in the `AZURE_LOCATION`
  repository variable. West Europe, the first choice, refused the owner's
  subscription: it is closed to new customers.
- No preview site per pull request yet.
- Deploys need no approval once merged.

## Worth knowing
- The site is public to anyone with the URL.
- Once deploys are on, every merge to `main` goes live, including merges Claude
  makes while building.
- The Bicep must not output the token: deployment outputs can be read back.
- Progress and slider values are kept per web address, so they do not follow
  from the current playable copy to the new one.

## Checked
- The Bicep compiles and lints, the workflows and script pass their linters, and
  every `az` flag used exists in Azure CLI 2.94.
- The owner's first bootstrap run got as far as the resource groups, then West
  Europe refused the identity. The script now validates the region first
  (`infra/preflight.bicep`), and reuses what an earlier run made.

## Not verified
- Whether validation catches a closed region, or only creation does.
- The deployment of the game. The sign-in and the Static Web App have run.
- An old community report says redeploying the Bicep can change the token. If it
  does, have the deploy workflow read the token at run time, using the same
  sign-in, and drop the secret.

## Possible later
- A custom domain.
- A preview site for each pull request.
- An ordinary Vite build for Azure, so that repeat visits can cache the assets.
