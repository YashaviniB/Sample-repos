/**
 * dataverseService.js
 *
 * Sample script that authenticates with Microsoft Entra ID and reads / updates
 * rows in Dataverse tables through the Dataverse Web API.
 *
 * Functions in this file and where they are called:
 *   logMessage()      -> used everywhere for timestamped logs
 *   getAccessToken()  -> called in 2 places: getRecord() and updateRecord()
 *   buildHeaders()    -> called in 2 places: getRecord() and updateRecord()
 *   getRecord()       -> called in 2 places: updateAccountPhone() and updateContactEmail()
 *   updateRecord()    -> called in 2 places: updateAccountPhone() and updateContactEmail()
 *
 * Requirements: Node.js 18+, packages "@azure/msal-node" and "dotenv".
 *   npm install @azure/msal-node dotenv
 *
 * Run:
 *   node dataverseService.js
 * Test without a Dataverse environment (no network calls):
 *   DRY_RUN=true node dataverseService.js
 */

require("dotenv").config();

// ------------------------------------------------------------------
// Configuration (values come from a .env file - never commit secrets)
// ------------------------------------------------------------------
const config = {
  tenantId: process.env.TENANT_ID,
  clientId: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  dataverseUrl: (process.env.DATAVERSE_URL || "https://yourorg.crm.dynamics.com").replace(/\/+$/, ""),
  apiVersion: "v9.2",
  dryRun: process.env.DRY_RUN === "true",
};

// Cached token so we only sign in once per run
let cachedToken = null;

// ------------------------------------------------------------------
// Function 1: logMessage - timestamped logging
// ------------------------------------------------------------------
function logMessage(level, message, details) {
  const line =
    `[${new Date().toISOString()}] [${level}] ${message}` +
    (details ? ` | ${JSON.stringify(details)}` : "");
  if (level === "ERROR") console.error(line);
  else if (level === "WARN") console.warn(line);
  else console.log(line);
}

// ------------------------------------------------------------------
// Function 2: getAccessToken - AUTHENTICATION METHOD
// Uses the OAuth 2.0 client-credentials flow with an Entra ID app registration.
// The app must be added as an Application User in the Dataverse environment.
// ------------------------------------------------------------------
async function getAccessToken() {
  // Reuse the token if it is still valid for at least 1 more minute
  if (cachedToken && cachedToken.expiresOn > Date.now() + 60 * 1000) {
    logMessage("INFO", "Using cached access token.");
    return cachedToken.value;
  }

  if (config.dryRun) {
    logMessage("WARN", "DRY_RUN is on - using a fake access token.");
    cachedToken = { value: "dry-run-token", expiresOn: Date.now() + 3600 * 1000 };
    return cachedToken.value;
  }

  const missing = ["tenantId", "clientId", "clientSecret"].filter((k) => !config[k]);
  if (missing.length) {
    throw new Error(`Missing settings: ${missing.join(", ")}. Add them to your .env file.`);
  }

  logMessage("INFO", "Signing in to Microsoft Entra ID...");
  const { ConfidentialClientApplication } = require("@azure/msal-node");
  const msalClient = new ConfidentialClientApplication({
    auth: {
      clientId: config.clientId,
      authority: `https://login.microsoftonline.com/${config.tenantId}`,
      clientSecret: config.clientSecret,
    },
  });

  const result = await msalClient.acquireTokenByClientCredential({
    scopes: [`${config.dataverseUrl}/.default`],
  });
  if (!result || !result.accessToken) {
    throw new Error("Authentication failed: no access token returned.");
  }

  cachedToken = { value: result.accessToken, expiresOn: result.expiresOn.getTime() };
  logMessage("INFO", "Authentication successful.", { expiresOn: result.expiresOn });
  return cachedToken.value;
}

// ------------------------------------------------------------------
// Function 3: buildHeaders - standard Dataverse Web API headers
// ------------------------------------------------------------------
function buildHeaders(token, extraHeaders = {}) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    "Content-Type": "application/json; charset=utf-8",
    "OData-MaxVersion": "4.0",
    "OData-Version": "4.0",
    ...extraHeaders,
  };
}

// ------------------------------------------------------------------
// Function 4: getRecord - read selected columns from one row
// ------------------------------------------------------------------
async function getRecord(entitySet, recordId, columns) {
  const token = await getAccessToken(); // call #1 of getAccessToken
  const url = `${config.dataverseUrl}/api/data/${config.apiVersion}/${entitySet}(${recordId})?$select=${columns.join(",")}`;
  logMessage("INFO", `Reading record from ${entitySet}.`, { recordId, columns });

  if (config.dryRun) {
    logMessage("WARN", "DRY_RUN - skipped GET request.", { url });
    return Object.fromEntries(columns.map((c) => [c, "(old value)"]));
  }

  const response = await fetch(url, { method: "GET", headers: buildHeaders(token) }); // call #1 of buildHeaders
  if (!response.ok) {
    throw new Error(`Read failed (HTTP ${response.status}): ${await response.text()}`);
  }
  return response.json();
}

// ------------------------------------------------------------------
// Function 5: updateRecord - update one or more columns on one row
// ------------------------------------------------------------------
async function updateRecord(entitySet, recordId, data) {
  const token = await getAccessToken(); // call #2 of getAccessToken
  const url = `${config.dataverseUrl}/api/data/${config.apiVersion}/${entitySet}(${recordId})`;
  logMessage("INFO", `Updating record in ${entitySet}.`, { recordId, data });

  if (config.dryRun) {
    logMessage("WARN", "DRY_RUN - skipped PATCH request.", { url });
    return true;
  }

  const response = await fetch(url, {
    method: "PATCH",
    headers: buildHeaders(token, { "If-Match": "*" }), // call #2 of buildHeaders
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    throw new Error(`Update failed (HTTP ${response.status}): ${await response.text()}`);
  }
  logMessage("INFO", "Record updated successfully.", { entitySet, recordId });
  return true;
}

// ------------------------------------------------------------------
// Business functions - each one calls getRecord() and updateRecord()
// ------------------------------------------------------------------

// Place #1: update the main phone number on an Account
async function updateAccountPhone(accountId, newPhone) {
  const before = await getRecord("accounts", accountId, ["name", "telephone1"]);
  logMessage("INFO", "Account before update.", before);
  await updateRecord("accounts", accountId, { telephone1: newPhone });
}

// Place #2: update the email address on a Contact
async function updateContactEmail(contactId, newEmail) {
  const before = await getRecord("contacts", contactId, ["fullname", "emailaddress1"]);
  logMessage("INFO", "Contact before update.", before);
  await updateRecord("contacts", contactId, { emailaddress1: newEmail });
}

// ------------------------------------------------------------------
// Main
// ------------------------------------------------------------------
async function main() {
  logMessage("INFO", "=== Dataverse sample started ===", { dryRun: config.dryRun });
  try {
    // Replace these sample IDs with real row IDs (GUIDs) from your environment
    await updateAccountPhone("00000000-0000-0000-0000-000000000001", "555-0100");
    await updateContactEmail("00000000-0000-0000-0000-000000000002", "someone@example.com");
    logMessage("INFO", "=== Dataverse sample finished ===");
  } catch (err) {
    logMessage("ERROR", "Sample failed.", { error: err.message });
    process.exitCode = 1;
  }
}

main();
