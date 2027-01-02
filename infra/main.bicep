// The game is one static file, so this is all the infrastructure it needs.
// No repository is linked: .github/workflows/deploy.yml uploads the build.
// Never output the deployment token; deployment outputs can be read back.

@description('Name of the Static Web App.')
param name string = 'cone-alone'

@description('Where the resource lives. The site itself is served globally.')
@allowed([
  'centralus'
  'eastasia'
  'eastus2'
  'westeurope'
  'westus2'
])
param location string = 'westeurope'

resource site 'Microsoft.Web/staticSites@2024-04-01' = {
  name: name
  location: location
  sku: {
    name: 'Free'
    tier: 'Free'
  }
  properties: {
    allowConfigFileUpdates: true
    stagingEnvironmentPolicy: 'Disabled' // no preview site per pull request
  }
}

output hostname string = site.properties.defaultHostname
