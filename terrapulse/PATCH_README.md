# TerraPulse 1.3.0 patch: Student Mode + Space Observatory

Contains only new and changed files, with their paths inside your `rudra-labs` repo.
Uses your existing `GEMINI_API_KEY` secret. Nothing else is required.

## Apply and deploy (GitHub Actions deploys on push)

    cd ~/RudraLabs
    Z=$(ls -t ~/Downloads/terrapulse-1.3.0-patch*.zip | head -1)
    unzip -o "$Z" -d .
    cd terrapulse
    npm install
    npm test
    npm run build
    cd ..
    git add terrapulse
    git commit -m "TerraPulse 1.3.0: Student Mode and Space Observatory"
    git push

The "Deploy terrapulse" workflow then builds and deploys it to terrapulse-67y.pages.dev.

## Optional

A free NASA API key (https://api.nasa.gov) gives the asteroid feed a higher limit than DEMO_KEY:

    cd ~/RudraLabs/terrapulse
    npx wrangler pages secret put NASA_API_KEY --project-name terrapulse

Secrets take effect on the next deployment, so push again or re-run the workflow after adding it.

## Check after deploying

- Turn on Student mode (top right), open Oceans: each chart shows "Explained simply", dotted words and a quiz. Switch to हिंदी.
- Open /space: picture of the day, asteroids, space weather and the satellite map should all load.
- Open /learn: the Student Hub and glossary.
