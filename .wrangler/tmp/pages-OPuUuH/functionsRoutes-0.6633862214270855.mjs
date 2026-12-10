import { onRequestGet as __api_auth_js_onRequestGet } from "/Users/Aseguillon/Documents/Pui-Puik Gaelle/functions/api/auth.js"
import { onRequestGet as __api_callback_js_onRequestGet } from "/Users/Aseguillon/Documents/Pui-Puik Gaelle/functions/api/callback.js"
import { onRequestPost as __api_checkout_js_onRequestPost } from "/Users/Aseguillon/Documents/Pui-Puik Gaelle/functions/api/checkout.js"
import { onRequestPost as __api_contact_js_onRequestPost } from "/Users/Aseguillon/Documents/Pui-Puik Gaelle/functions/api/contact.js"
import { onRequestGet as __api_stock_js_onRequestGet } from "/Users/Aseguillon/Documents/Pui-Puik Gaelle/functions/api/stock.js"
import { onRequestPost as __api_stripe_webhook_js_onRequestPost } from "/Users/Aseguillon/Documents/Pui-Puik Gaelle/functions/api/stripe-webhook.js"

export const routes = [
    {
      routePath: "/api/auth",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_auth_js_onRequestGet],
    },
  {
      routePath: "/api/callback",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_callback_js_onRequestGet],
    },
  {
      routePath: "/api/checkout",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_checkout_js_onRequestPost],
    },
  {
      routePath: "/api/contact",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_contact_js_onRequestPost],
    },
  {
      routePath: "/api/stock",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_stock_js_onRequestGet],
    },
  {
      routePath: "/api/stripe-webhook",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_stripe_webhook_js_onRequestPost],
    },
  ]