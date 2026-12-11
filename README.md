# Le monde de Puik-Puik

Site statique de boucles d'oreilles faites main, hébergé sur **Cloudflare Pages**, avec paiement **Stripe**, stock automatique et administration **Decap CMS** pour Gaëlle.

## Contenu du dépôt

- `index.html`, `merci.html`, `annule.html`, pages légales : le site.
- `data/products.json` : le catalogue. `data/site.json` : textes et frais de port.
- `functions/api/` : fonctions serveur (Cloudflare Pages Functions)
  - `checkout.js` : crée le paiement Stripe (prix relus côté serveur) ;
  - `stripe-webhook.js` : après paiement, décompte le stock et envoie l'e-mail de commande ;
  - `stock.js` : exemplaires vendus ; `contact.js` : formulaire de contact par e-mail ;
  - `auth.js`, `callback.js` : connexion GitHub de l'administration.
- `admin/` : administration (Decap CMS).

## Lancer en local

```bash
npm install
# fichier .env à la racine (jamais commité) :
#   STRIPE_SECRET_KEY=sk_test_...
npx wrangler pages dev . --kv STOCK --binding-file .env
```

Ouvrir http://localhost:8788. Carte de test : `4242 4242 4242 4242`, date future, CVC quelconque.

## Déployer sur Cloudflare Pages

1. Compte gratuit sur https://dash.cloudflare.com (sans carte bancaire).
2. **Workers & Pages → Create → Pages → Connect to Git** : choisir `Gaelle61/puik-puik`, branche `main`. Commande de build : `npm install`. Dossier de sortie : `.`
3. **Settings → Variables and Secrets** (Production), ajouter : `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `NOTIFY_EMAIL` (adresse qui reçoit les commandes), `FROM_EMAIL` (`Puik-Puik <commandes@lemondepuikpuik.fr>`), `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`.
   Pour les e-mails, le domaine doit être vérifié dans https://resend.com (Domains → Auto configure avec Cloudflare). Sans cela, Resend refuse (403) tout envoi vers une autre adresse que celle du compte.
4. **Storage & Databases → KV** : créer un espace `puik-stock`, puis dans le projet **Settings → Bindings → Add → KV namespace**, nom de variable **`STOCK`** (exactement).
5. **Custom domains** : ajouter `lemondepuikpuik.fr`.
6. Après toute modification de variable ou de liaison, relancer un déploiement.

Chaque enregistrement dans l'administration déclenche un déploiement automatique, gratuit.

## Optimisations

- `_headers` : photos gardées 7 jours par le navigateur, `/admin` jamais mis en cache.
- `404.html` : page « introuvable » au style du site.
- Miniatures : `scripts/thumbs.mjs` crée au déploiement (`npm install`) les miniatures WebP manquantes de `img/m` vers `img/t`.
- Badge « Nouveau » : affiché 30 jours après le champ « Date d'ajout » (`added` dans `data/products.json`, rempli automatiquement dans l'administration).
- Statistiques sans cookies : Cloudflare → Workers & Pages → projet → **Metrics → Web Analytics → Enable** (gratuit, aucun code à ajouter).
- Sauvegarde : tout l'historique du catalogue est dans Git (`git log data/products.json`).

- Emballage cadeau : option au panier (`gift_eur` dans `data/site.json`, 2 € par défaut) avec petit mot, repris dans l'e-mail de commande.
- Newsletter : le formulaire du pied de page enregistre l'adresse (KV) et prévient Gaëlle par e-mail. Facultatif : variable `RESEND_AUDIENCE_ID` pour les ajouter aussi à une audience Resend.

## Stripe

- Webhook (Développeurs → Webhooks) : `https://lemondepuikpuik.fr/api/stripe-webhook`, événement `checkout.session.completed`. Copier la « clé de signature » dans `STRIPE_WEBHOOK_SECRET`.
- Frais de port : `data/site.json` (`shipping_eur`) ou dans l'administration, section « Textes et livraison ».

## Administration (Gaëlle)

Adresse : `https://lemondepuikpuik.fr/admin`. Connexion avec son compte GitHub (propriétaire du dépôt).

Mise en place, une seule fois : GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.
- Homepage URL : `https://lemondepuikpuik.fr`
- Authorization callback URL : `https://lemondepuikpuik.fr/api/callback`
- Copier le Client ID dans `GITHUB_CLIENT_ID` et générer un Client secret pour `GITHUB_CLIENT_SECRET`.

Stock : champ « Exemplaires en stock » (1 par défaut). Quand tout est vendu, le modèle s'affiche « Vendu ». Pour une nouvelle série, augmenter ce nombre.
