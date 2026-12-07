(() => {
  "use strict";

  // The player survey is an optional, quiet link under the final App Store button.
  // It stays hidden unless config.js names a valid HTTP or HTTPS URL.
  const surveyUrl = window.VANTAGE_CONFIG?.surveyUrl?.trim();
  if (surveyUrl) {
    try {
      const destination = new URL(surveyUrl);
      if (!["https:", "http:"].includes(destination.protocol)) {
        throw new Error("The survey must use an HTTP or HTTPS URL.");
      }
      document.querySelectorAll("[data-survey-link]").forEach((link) => {
        link.href = destination.href;
        link.hidden = false;
      });
    } catch {
      console.warn("Vantage: set a valid surveyUrl in config.js or leave it empty.");
    }
  }

  const year = document.getElementById("copyright-year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
