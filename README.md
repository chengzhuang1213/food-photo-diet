# Diet Photo Log MVP

Expo SDK 54 managed workflow app with a Node.js + Express backend for food-photo nutrition analysis.

## Install

```bash
npm install
```

The root project uses npm workspaces, so this installs both the Expo app dependencies and the `server` dependencies.

## Configure The Backend

Create `server/.env`:

```bash
OPENAI_API_KEY=your_api_key_here
OPENAI_MODEL=gpt-5.5
PORT=3001
```

Do not put `OPENAI_API_KEY` in the Expo app.

## Run

Start the API server:

```bash
npm run server
```

Start Expo:

```bash
npx expo start
```

Start the Vite web MVP:

```bash
npm run webapp
```

The web app runs on `http://localhost:5173` and proxies `/api/analyze-food` to the Express API on `http://localhost:3001`.

For Expo Go on a physical phone, set the API URL in `App.tsx` to your computer LAN IP if `localhost` is not reachable from the phone:

```ts
const API_BASE_URL = "http://192.168.1.10:3001";
```

## API

`POST /analyze-food`

The web MVP calls the same backend through `POST /api/analyze-food`.

Request:

```json
{
  "imageBase64": "...",
  "mimeType": "image/jpeg"
}
```

## Web MVP

- Vite React app in `web/`
- Uploads food photos from browser file input
- Converts image files to base64 in the browser
- Calls backend `/api/analyze-food`
- Lets users edit AI results before saving
- Stores records in IndexedDB
- Supports date browsing and daily totals
- Includes `manifest.webmanifest` and `sw.js` for PWA install support

Response:

```json
{
  "foods": [
    {
      "name": "string",
      "estimatedGrams": 100,
      "calories": 100,
      "sugarGrams": 0,
      "proteinGrams": 0,
      "carbsGrams": 0,
      "fatGrams": 0,
      "confidence": "medium"
    }
  ],
  "total": {
    "calories": 100,
    "sugarGrams": 0,
    "proteinGrams": 0,
    "carbsGrams": 0,
    "fatGrams": 0
  },
  "notes": "string"
}
