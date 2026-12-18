const path = require("path");
const swaggerUi = require("swagger-ui-express");
const YAML = require("yamljs");

const swaggerDocument = YAML.load(
  path.join(__dirname, "../../docs/openapi.yaml"),
);

const swaggerUiOptions = {
  explorer: true,

  customSiteTitle: "ORLIN CRM API Documentation",

  swaggerOptions: {
    persistAuthorization: false,

    withCredentials: true,

    displayRequestDuration: true,

    filter: true,

    tryItOutEnabled: true,

    requestInterceptor: (request) => {
      const method = (request.method || "GET").toUpperCase();

      const unsafeMethods = ["POST", "PUT", "PATCH", "DELETE"];

      if (unsafeMethods.includes(method)) {
        request.headers = request.headers || {};

        request.headers["X-ORLIN-CSRF"] = "1";
      }

      return request;
    },
  },
};

module.exports = {
  swaggerUi,
  swaggerDocument,
  swaggerUiOptions,
};
