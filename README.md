# Le monde de Puik-Puik

Boutique en ligne des boucles d'oreilles faites main par Gaëlle.
Site statique hébergé sur Netlify, paiement par Stripe, catalogue modifiable sans code via `/admin`.

## Contenu du dépôt

| Fichier / dossier | Rôle |
|---|---|
| `index.html` | La boutique (design, panier, appel au paiement) |
| `data/products.json` | Le catalogue : une entrée par modèle (`ref`, `name`, `image`, `season`, `size`, `price`, `available`) |
| `data/site.json` | Les textes éditoriaux, les étapes, les FAQ et les frais de port |
| `img/` | Photos (`img/m/` = photos des modèles) |
| `netlify/functions/checkout.js` | Crée la session de paiement Stripe. Relit les prix dans `data/products.json` côté serveur |
| `merci.html` / `annule.html` | Pages de retour après paiement réussi / annulé |
| `admin/` | Interface d'administration Decap CMS |
| `netlify.toml` | Configuration Netlify |

## Lancer le site en local

Prérequis : Node.js 18 ou plus récent.

```bash
npm install
npx netlify dev
```

Le site s'ouvre sur <http://localhost:8888>. `netlify dev` sert les pages **et** la fonction de paiement.

Pour tester le paiement en local, créez un fichier `.env` à la racine (il est ignoré par git, ne le commitez jamais) :

```
STRIPE_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxxxxxxxxxx
```

La clé de test se trouve dans le [tableau de bord Stripe](https://dashboard.stripe.com/test/apikeys) (mode test activé).
Relancez `npx netlify dev` après avoir créé ou modifié `.env`.

## Déployer sur Netlify depuis GitHub

1. Sur [app.netlify.com](https://app.netlify.com) : **Add new site → Import an existing project → GitHub**, puis choisissez le dépôt `puik-puik`.
2. Laissez les réglages proposés (ils viennent de `netlify.toml` : publication du dossier `.`, fonctions dans `netlify/functions`). Aucune commande de build n'est nécessaire.
3. Cliquez sur **Deploy**. Chaque push sur `main` (y compris les modifications faites depuis `/admin`) redéploie automatiquement le site.

## Ajouter la clé Stripe

1. Netlify : **Site configuration → Environment variables → Add a variable**.
2. Nom : `STRIPE_SECRET_KEY`, valeur : votre clé secrète Stripe (`sk_test_…` pour tester, `sk_live_…` pour encaisser réellement). Cochez au minimum le scope **Functions**.
3. Redéployez (**Deploys → Trigger deploy → Deploy site**) pour que la fonction prenne la nouvelle clé.

> La clé secrète ne doit **jamais** apparaître dans le code, dans `index.html` ni dans un commit.

## Tester un paiement

Avec une clé `sk_test_…`, ajoutez des boucles au panier puis cliquez sur **Payer ma commande**. Sur la page Stripe :

- Carte : `4242 4242 4242 4242`
- Date d'expiration : n'importe quelle date future (ex. `12/34`)
- CVC : n'importe quels 3 chiffres (ex. `123`)
- Adresse : n'importe quelle adresse en France

Après le paiement, vous arrivez sur `merci.html` (le panier est vidé). Le paiement apparaît dans le tableau de bord Stripe, onglet **Paiements** (mode test), avec l'adresse de livraison et les références commandées.
Pour tester un refus : carte `4000 0000 0000 0002`.

## Administration du catalogue (pour Gaëlle)

### Mise en place (une seule fois)

1. Netlify : **Site configuration → Identity → Enable Identity**.
2. Dans **Identity → Registration**, choisissez **Invite only** (personne ne peut créer de compte sans invitation).
3. Dans **Identity → Services → Git Gateway**, cliquez sur **Enable Git Gateway**.
4. Onglet **Identity** du site : **Invite users**, saisissez l'adresse e-mail de la créatrice.
5. Elle reçoit un e-mail, clique sur le lien, choisit un mot de passe : elle est redirigée vers l'administration.

> Bon à savoir : Netlify Identity reste disponible, mais Netlify considère **Git Gateway** comme déprécié (il continue de fonctionner, sans nouvelles corrections fonctionnelles). Si un jour l'activation n'est plus possible, Decap CMS propose d'autres méthodes de connexion (backend `github` avec un compte GitHub pour la créatrice, ou DecapBridge) : seul le bloc `backend` de `admin/config.yml` change.

### Utilisation

Rendez-vous sur `https://<votre-site>.netlify.app/admin/`, connectez-vous, puis ouvrez **Boutique** pour modifier les textes, les étapes de commande, les FAQ ou les frais de port, et **Modèles** pour gérer le catalogue.

L'administration et la fenêtre de connexion sont configurées en français. Certains messages des services externes, notamment les e-mails d'invitation ou les erreurs techniques, peuvent néanmoins apparaître en anglais.

- **Modifier** un modèle : changez le nom, la photo, la saison, la taille ou le prix, puis **Publier**.
- **Masquer** un modèle vendu : décochez **Disponible** (il disparaît du site et ne peut plus être payé).
- **Ajouter** un modèle : bouton « Ajouter modèle », en donnant une référence **unique** au format `PR-18`, `ET-16`, `AU-10`, `HI-11`…
- Les photos envoyées sont rangées dans `img/m/`.

Chaque publication crée un commit sur GitHub et le site se met à jour en une à deux minutes.

### Modifier les textes et les frais de port

Dans **Boutique → Textes et livraison**, Gaëlle peut modifier le bandeau, les textes d'accueil et de l'atelier, les étapes de commande, les questions fréquentes, le libellé et le montant des frais de port. Les modifications publiées sont commitées dans `data/site.json`, déclenchent un redéploiement et s'appliquent aux paiements suivants. La livraison reste limitée à la France.
