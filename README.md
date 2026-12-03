<h1 align="center">Serveur Adaptatif</h1>

<p align="center">
  <img
    src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,nestjs,nodejs,fastify,pnpm,nginx"
    alt="Technologies utilisées : Next.js, React, TypeScript, Tailwind CSS, NestJS, Node.js, Fastify, pnpm et Nginx"
  />
</p>

## Présentation du projet

Le projet **Serveur Adaptatif** a pour objectif de faire fonctionner un serveur web en tenant compte de l'énergie réellement disponible.

Le serveur peut héberger plusieurs sites, pages et services ayant des niveaux de priorité et des consommations différentes. Lorsque l'énergie devient limitée, il doit être capable d'adapter automatiquement son fonctionnement afin de prolonger au maximum son autonomie.

L'idée principale est donc d'arbitrer entre les différents services :

- conserver en priorité les pages et fonctions indispensables ;
- limiter ou désactiver les traitements trop coûteux lorsque la batterie baisse ;
- reporter certaines tâches à un moment où davantage d'énergie sera disponible ;
- profiter des périodes d'énergie abondante pour anticiper des calculs et préparer du contenu.

## Travail réalisé

Nous avons développé une première version fonctionnelle comprenant :

- un backend capable de récupérer et de surveiller l'état d'une batterie
- un moteur de décision reposant sur cinq niveaux d'énergie
- des règles permettant d'autoriser, de limiter ou de désactiver certaines actions
- la gestion de plusieurs sites et services avec des priorités différentes
- un système de tâches immédiates ou différées selon l'énergie disponible
- la gestion de périodes de fonctionnement et de dérogations manuelles
- un tableau de bord permettant de visualiser l'état du serveur et de la batterie
- une interface d'administration pour agir sur les services et leur configuration
- des mécanismes d'authentification et de contrôle d'accès
- des routes de supervision et de vérification de l'état du serveur
- des tests unitaires, des tests d'API et des scénarios Playwright

Le projet est organisé autour d'un frontend réalisé avec **Next.js et React**, et d'un backend réalisé avec **NestJS et Fastify**.

## Les niveaux de fonctionnement

### Niveau 0 — Arrêt

Le serveur procède à un arrêt propre. Les traitements et les services ne sont plus exécutés.

### Niveau 1 — Survie

Seuls les éléments indispensables restent accessibles, notamment les contenus déjà mis en cache et les informations nécessaires au suivi énergétique.

### Niveau 2 — Économie

Le serveur continue de fonctionner de manière limitée. Les générations à la demande sont réservées aux pages prioritaires et les traitements non essentiels sont reportés.

### Niveau 3 — Fonctionnement normal

Les services principaux sont disponibles. Le serveur peut également anticiper certains traitements lorsqu'une baisse future du niveau de batterie est prévue.

### Niveau 4 — Énergie abondante

Lorsque l'énergie est disponible en quantité suffisante, le serveur peut effectuer des opérations supplémentaires :

- régénération de contenus
- préparation du cache
- compression
- calculs anticipés
- préparation de contenus hors ligne
- exécution des tâches précédemment reportées

Les permissions associées à chaque niveau sont regroupées dans le fichier [`backend/rules.json`](backend/rules.json). Elles peuvent ainsi évoluer sans modifier directement le moteur de décision.

## Écoconception et mesure

Le projet ne se limite pas à l'arrêt de services. Il cherche également à réduire le coût des contenus et des traitements exécutés par le serveur.

Plusieurs pistes ont été étudiées ou intégrées au prototype :

- utilisation du cache
- réduction des traitements lorsque l'énergie est faible
- report des tâches lourdes
- pré-calcul lorsque l'énergie est abondante
- compression des contenus
- mesure du nombre de requêtes, du poids transféré et du temps de chargement avec Playwright
- affichage d'informations de suivi dans le tableau de bord

## Vérification de l'API avec curl

Une fois le backend lancé, les routes liées à la batterie peuvent être testées directement avec `curl`. Les exemples suivants nécessitent également `jq` pour lire les réponses JSON.

### 1. Connexion et récupération du JWT

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/innovant/battery/login \
  -H "Content-Type: application/json" \
  -d '{"password":"VOTRE_MOT_DE_PASSE"}' \
  | jq -r '.access_token')
```

### 2. Vérification du token

```bash
echo "$TOKEN"
```

### 3. Récupération de la liste des batteries

```bash
curl -s \
  -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/innovant/battery/list | jq
```

### 4. Sélection d'une batterie

L'identifiant de la première batterie peut être récupéré automatiquement :

```bash
BATTERY_ID=$(curl -s \
  -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/innovant/battery/list \
  | jq -r '.[0].id')

echo "$BATTERY_ID"
```

### 5. Informations d'une batterie

```bash
curl -s \
  -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/innovant/battery/$BATTERY_ID" | jq
```

### 6. Pourcentage de batterie

```bash
curl -s \
  -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/innovant/battery/$BATTERY_ID/percentage" | jq
```

### 7. État de la batterie

```bash
curl -s \
  -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/innovant/battery/$BATTERY_ID/state" | jq
```

## Installation automatique du serveur

Le dossier [`installation`](installation/) contient les scripts préparés pour déployer le projet sur une machine **Debian ou Ubuntu**.

Le script principal peut être récupéré avec `curl`, puis lancé avec les droits administrateur :

```bash
curl -fL \
  https://raw.githubusercontent.com/Sowin1/serveur-web-adaptatif/main/installation/installation.sh \
  -o installation.sh

sudo bash installation.sh
```

L'installation réalise ensuite automatiquement les opérations suivantes :

- installation de Node.js, pnpm et Nginx
- récupération du projet depuis GitHub
- installation des dépendances et compilation du frontend et du backend
- création du fichier d'environnement à partir des informations saisies
- création des services systemd `backend` et `frontend`
- démarrage automatique des deux applications
- configuration de Nginx comme reverse proxy
- limitation de la taille et de la durée de conservation des journaux systemd
- suppression des fichiers sources et d'installation inutiles sur le serveur final

Le script [`installation/initInstall.sh`](installation/initInstall.sh) effectue la compilation et la configuration système. Le fichier [`installation/installServer.mjs`](installation/installServer.mjs) fournit l'interface locale utilisée pour générer la configuration du serveur
