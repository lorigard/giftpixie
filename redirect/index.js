// Forwards giftpixie.app (and www) to the app, keeping the path and query.
// Permanent address decision: docs/HOSTING_PLAN.md ("Product domains").
const APP = "https://giftplanner.helloloucreative.com";

export default {
  fetch(request) {
    const url = new URL(request.url);
    return Response.redirect(APP + url.pathname + url.search, 301);
  },
};
