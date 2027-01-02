#!/usr/bin/env bash
# Lets GitHub Actions sign in to Azure, so that everything else can be a workflow.
# Run once, by hand, after `az login` and `gh auth login`. Safe to run again.
set -euo pipefail

REPO=${REPO:-chrisabbotthauxwell/cone-alone}
HERE=$(cd "$(dirname "$0")" && pwd)
APP_GROUP=rg-cone-alone                 # the workflows can change what is in here
IDENTITY_GROUP=rg-cone-alone-identity   # and not who is trusted, which is in here
IDENTITY=id-cone-alone-deploy

for tool in az gh; do
  command -v "$tool" >/dev/null || { echo "$tool is not installed." >&2; exit 1; }
done

# The region: what you ask for, else what was used last time, else East US 2.
LOCATION=${LOCATION:-$(gh variable get AZURE_LOCATION --repo "$REPO" 2>/dev/null || true)}
LOCATION=${LOCATION:-eastus2}
case $LOCATION in
  centralus | eastasia | eastus2 | westeurope | westus2) ;;
  *) echo "Static Web Apps cannot be created in '$LOCATION'. Use centralus, eastasia, eastus2, westeurope or westus2." >&2; exit 1 ;;
esac

region_refused() {
  cat >&2 <<REFUSED

Azure refused '$LOCATION' (the reason is above). No identity or access was set up.
Some regions are closed to new customers. Try another:
  LOCATION=centralus infra/bootstrap.sh
REFUSED
  exit 1
}

subscription=$(az account show --query id -o tsv)
tenant=$(az account show --query tenantId -o tsv)
echo "Subscription: $(az account show --query name -o tsv) ($subscription)"
echo "Repository:   $REPO"
echo "Region:       $LOCATION"
read -r -p "Set up deployment from this repository into this subscription? [y/N] " answer
[[ $answer == [yY] ]] || { echo "Nothing changed."; exit 1; }

# GitHub names itself to Azure with this prefix. Newer repositories include
# numeric ids, so ask rather than assume.
prefix=$(gh api "repos/$REPO/actions/oidc/customization/sub" --jq '.sub_claim_prefix // ""')
if [[ -z $prefix ]]; then
  prefix=$(gh api "repos/$REPO" --jq '"repo:\(.owner.login)@\(.owner.id)/\(.name)@\(.id)"')
fi
[[ $prefix == repo:* ]] || prefix="repo:$prefix"
subject="$prefix:ref:refs/heads/main"

echo "Registering resource providers..."
az provider register --namespace Microsoft.Web --wait
az provider register --namespace Microsoft.ManagedIdentity --wait

echo "Creating resource groups..."
# A group that is already there stays put: what is in it may be in another region.
for group in "$APP_GROUP" "$IDENTITY_GROUP"; do
  if [[ $(az group exists --name "$group") != true ]]; then
    az group create --name "$group" --location "$LOCATION" --output none || region_refused
  fi
done

if ! az identity show --resource-group "$IDENTITY_GROUP" --name "$IDENTITY" --output none 2>/dev/null; then
  echo "Checking that Azure will accept '$LOCATION' (creates nothing)..."
  az deployment group validate --resource-group "$APP_GROUP" --template-file "$HERE/preflight.bicep" \
    --parameters location="$LOCATION" --output none || region_refused
  echo "Creating the identity..."
  az identity create --resource-group "$IDENTITY_GROUP" --name "$IDENTITY" --location "$LOCATION" --output none || region_refused
fi
client=$(az identity show --resource-group "$IDENTITY_GROUP" --name "$IDENTITY" --query clientId -o tsv)
principal=$(az identity show --resource-group "$IDENTITY_GROUP" --name "$IDENTITY" --query principalId -o tsv)

echo "Trusting $subject"
az identity federated-credential create --name github-main \
  --resource-group "$IDENTITY_GROUP" --identity-name "$IDENTITY" \
  --issuer https://token.actions.githubusercontent.com \
  --subject "$subject" --audiences api://AzureADTokenExchange --output none

echo "Giving it Contributor on $APP_GROUP..."
scope=$(az group show --name "$APP_GROUP" --query id -o tsv)
# A brand new identity can take a minute to be visible everywhere.
for attempt in 1 2 3 4 5 6; do
  az role assignment create --assignee-object-id "$principal" --assignee-principal-type ServicePrincipal \
    --role Contributor --scope "$scope" --output none && break
  [[ $attempt == 6 ]] && exit 1
  echo "Not ready yet, trying again in 20 seconds..."
  sleep 20
done

echo "Saving the ids as repository variables (they are not secrets)..."
gh variable set AZURE_CLIENT_ID --repo "$REPO" --body "$client"
gh variable set AZURE_TENANT_ID --repo "$REPO" --body "$tenant"
gh variable set AZURE_SUBSCRIPTION_ID --repo "$REPO" --body "$subscription"
gh variable set AZURE_LOCATION --repo "$REPO" --body "$LOCATION"

cat <<DONE

Done. Next (see infra/README.md):
  1. gh workflow run infra.yml --repo $REPO
  2. Save the deployment token as a GitHub secret.
  3. gh workflow run deploy.yml --repo $REPO
DONE
