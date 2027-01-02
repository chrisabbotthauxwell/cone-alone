using './main.bicep'

param name = 'cone-alone'
// infra/bootstrap.sh records the region you chose; the workflow passes it in.
param location = readEnvironmentVariable('AZURE_LOCATION', 'eastus2')
