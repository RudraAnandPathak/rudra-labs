# TerraPulse 1.2.0 patch: "Ask TerraPulse" chat

Apply on top of terrapulse 1.1.0 (the latest release). Contains only changed/new files.
Needs the existing GEMINI_API_KEY secret. Nothing else to configure.

    cd ~/path/to/terrapulse
    unzip -o ~/Downloads/terrapulse-chat-patch.zip -d .
    npm install
    npm test
    npm run build
    npx wrangler pages deploy dist --project-name terrapulse
