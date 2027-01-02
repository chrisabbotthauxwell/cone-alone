# Azure hosting

The game is hosted on Azure Static Web Apps (Free plan). The resource is defined
in `main.bicep`, and GitHub Actions does the rest. Decisions and reasons are in
[the plan](../docs/plan/04-azure-hosting.md).

## First run

You need an Azure subscription where you are Owner (or can create resource
groups and assign roles), and the `az` and `gh` command-line tools.

Run these from a clone of the repository with the latest `main`.

### 1. Sign in

```bash
az login
```

```bash
gh auth login
```

If you have more than one subscription, pick the one to use:

```bash
az account set --subscription "<name or id>"
```

### 2. Bootstrap

```bash
infra/bootstrap.sh
```

It shows the subscription and region and asks before changing anything. It
creates:

- `rg-cone-alone`, for the app, and `rg-cone-alone-identity`
- a managed identity that only this repository's `main` branch can sign in as,
  with Contributor on `rg-cone-alone` and nothing else
- the repository variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`,
  `AZURE_SUBSCRIPTION_ID` and `AZURE_LOCATION`

No password or key is created or stored.

#### Choosing a region

The default is `eastus2`. The site is served globally, so the region hardly
matters to players. To choose another that Static Web Apps offers (`centralus`,
`eastasia`, `eastus2`, `westeurope`, `westus2`):

```bash
LOCATION=centralus infra/bootstrap.sh
```

Azure closes some regions, West Europe among them, to customers with nothing
there yet
([why](https://learn.microsoft.com/azure/azure-resource-manager/troubleshooting/error-region-access-policy)).
Before creating the identity, the script asks Azure to validate the region
without creating anything. If a region is refused, run it again with another.

### 3. Create the Static Web App

```bash
gh workflow run infra.yml
```

```bash
gh run watch
```

The run's summary gives the site's address.

### 4. Add the deployment token as a GitHub secret

This reads the token from Azure and hands it straight to GitHub, so it is never
shown on screen or saved to a file:

```bash
az staticwebapp secrets list --name cone-alone --resource-group rg-cone-alone --query properties.apiKey -o tsv | gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN --repo chrisabbotthauxwell/cone-alone
```

Check that it is there (this shows names only):

```bash
gh secret list
```

Anyone with the token can replace the site, so do not commit it or paste it into
a chat or an issue.

### 5. Deploy

```bash
gh workflow run deploy.yml
```

Open the site and check that it loads, plays and locks the mouse.

## After that

| When | What runs |
| --- | --- |
| Pull request | `ci.yml`: tests and build. If `infra/` changed, the Bicep is compiled too |
| Merge to `main` | `deploy.yml`: tests, build, deploy |
| Merge to `main` that changes `infra/` | `infra.yml` also runs what-if, then deploys the Bicep |

**Every merge to `main` goes live**, and the site is public to anyone with the
address.

## Replacing the token

```bash
az staticwebapp secrets reset-api-key --name cone-alone --resource-group rg-cone-alone
```

Then repeat step 4.

## Removing everything

```bash
az group delete --name rg-cone-alone
```

```bash
az group delete --name rg-cone-alone-identity
```

Then delete the secret and the four variables in the repository's settings.
