// Only ever validated, never deployed: bootstrap.sh uses it to ask whether Azure
// will accept these resources in a region before it creates them.
param location string

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-cone-alone-preflight'
  location: location
}

module site 'main.bicep' = {
  name: 'preflight-site'
  params: {
    location: location
  }
}
